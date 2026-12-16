'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const contract = require('../src/services/experimentalBudgetContract');
const budgetRuntime = require('../bin/codex-experimental-budget.cjs');
const sessionRuntime = require('../bin/agent-runtime-experimental-session.cjs');
const events = require('../bin/agent-runtime-events.cjs');
const store = require('../src/services/experimentalBudgetStore');
let world;
const budget = tokens => ({accountingMode:contract.MODE,costUsd:null,tokens,latencyMs:60000,events:100});
test.before(async () => {world = await fixture.create();});
test.after(async () => {if(world)await fixture.close(world);});

function stateFor(group) {
  const emitted = [];
  return {mission:fixture.mission(group,group.parentId),executionBudget:{...group.budget},
    emitted,emit:event => emitted.push(event),eventCount:0,exactTokens:0,estimatedTokens:0,
    buffer:'',finalReportText:'',observedCostUsd:0,requiredTools:new Set(),observedTools:new Set(),
    child:{stdout:new PassThrough(),stderr:new PassThrough(),kill:()=>{}},
    pendingConscienceOp:Promise.resolve(),hasAgentInDb:false};
}

function turn(state, usage) {
  const lines = [{type:'turn.started'},{type:'turn.completed',usage}];
  events.handleStdout(state,Buffer.from(lines.map(line=>JSON.stringify(line)).join('\n')+'\n'));
}

test('strategy metrics distinguish budget amounts from measured session usage', () => {
  const strategy = require('../src/services/strategyExecutionEvents');
  for (const [eventType, tokens] of [['EXPERIMENTAL_BUDGET_RESERVED',32768], ['EXPERIMENTAL_BUDGET_RECONCILED',131072]]) {
    const delta = strategy.metricDelta({ accountingMode:contract.MODE, tokens }, {}, eventType);
    assert.equal(delta.tokens,0);
    assert.equal(delta.billableTokens,0);
  }
  const receipt = { usage:{ input_tokens:17456, cached_input_tokens:12288, output_tokens:422 },
    modelUsageAccounting:{scope:'execution_run_measured_total'} };
  const measured = strategy.metricDelta(receipt,{},'AGENT_STEP');
  assert.equal(measured.tokens,17878);
  assert.equal(measured.billableTokens,5590);
  assert.equal(strategy.metricDelta(receipt,measured,'AGENT_COMPLETED').tokens,0);
  assert.equal(strategy.exceededGuardrail(measured,budget(32768)),null);
  assert.match(strategy.exceededGuardrail({tokens:32769},budget(32768)),/tokens budget exceeded/);
  assert.equal(strategy.metricDelta({tokens:7},{},'AGENT_STEP').tokens,7);
});

test('multiple turn receipts are summed, cache is counted, terminal summary is cumulative',async () => {
  const group = await fixture.collective(world,budget(10000));
  const state = stateFor(group);
  await sessionRuntime.start(state);
  budgetRuntime.markStarted(state);
  turn(state,{input_tokens:400,output_tokens:100,cached_input_tokens:300});
  turn(state,{input_tokens:300,output_tokens:50,cached_input_tokens:100});
  state.emit({eventType:'AGENT_COMPLETED',payload:{usage:{tokens:1,cost_usd:0}}});
  await sessionRuntime.finish(state,0);
  const result = await store.status(group.db,group.scope.id);
  assert.equal(result.observedTokens,850);
  assert.equal(result.chargedTokens,850);
  assert.equal(state.exactTokens,450);
  const summary = state.emitted.find(event=>event.eventType==='AGENT_COMPLETED').payload;
  assert.equal(summary.usage.tokens,850);
  assert.equal(summary.usage.cost_usd,null);
  assert.equal(summary.usage.costStatus,'unknown');
  assert.equal(summary.modelUsageAccounting.scope,'execution_run_measured_total');
  const metric = require('../src/services/metabolicLedgerRuntimeBridge').runtimeMeasurements({
    tokenUsageObserved:true,exactTokens:state.exactTokens,experimentalBudgetUsage:state.experimentalBudget.usage});
  assert.equal(metric.inputTokens.value,700);
  assert.equal(metric.runtimeCostUsd.source,'unavailable');
});

test('missing usage retains full reservation and records uncertainty',async () => {
  const group = await fixture.collective(world,budget(10000));
  const state = stateFor(group);
  await sessionRuntime.start(state);
  budgetRuntime.markStarted(state);
  turn(state,{});
  await sessionRuntime.finish(state,1);
  const result = await store.status(group.db,group.scope.id);
  assert.equal(result.chargedTokens,10000);
  assert.equal(result.uncertainSessions,1);
  assert.ok(state.budgetStopped);
  const missingGroup = await fixture.collective(world,budget(100));
  const missing = stateFor(missingGroup);
  await sessionRuntime.start(missing);
  budgetRuntime.markStarted(missing);
  await sessionRuntime.finish(missing,0);
  const summary = budgetRuntime.usagePayload(missing,{usage:{tokens:0}});
  assert.equal(summary.modelUsageAccounting.complete,false);
  assert.equal((await store.status(missingGroup.db,missingGroup.scope.id)).uncertainSessions,1);
});

test('receipts after an observed stop are still recorded without clipping the overrun',async () => {
  const group = await fixture.collective(world,budget(100));
  const state = stateFor(group);
  await sessionRuntime.start(state);
  budgetRuntime.markStarted(state);
  turn(state,{input_tokens:100,output_tokens:20,cached_input_tokens:90});
  assert.equal(state.budgetStopped.dimension,'experimental_session_tokens');
  assert.equal(state.budgetStopped.observed,120);
  assert.equal(state.budgetStopped.limit,100);
  turn(state,{input_tokens:10,output_tokens:5});
  await sessionRuntime.finish(state,1);
  const result = await store.status(group.db,group.scope.id);
  assert.equal(result.observedTokens,135);
  assert.equal(result.overrunTokens,35);
});

test('known pre-spawn failure releases reservation without inventing token usage',async () => {
  const group = await fixture.collective(world,budget(100));
  const state = stateFor(group);
  await sessionRuntime.start(state);
  await sessionRuntime.finish(state,1);
  const result = await store.status(group.db,group.scope.id);
  assert.equal(result.chargedTokens,0);
  assert.equal(result.remainingTokens,100);
  assert.equal(result.costUsd,null);
});

test('deadline expiring during CLI preparation prevents process admission',async () => {
  const group = await fixture.collective(world,budget(100));
  const state = stateFor(group);
  await sessionRuntime.start(state);
  await group.db.run('UPDATE experimental_model_budget_scopes SET deadline_at=? WHERE id=?',Date.now()-1,group.scope.id);
  await assert.rejects(sessionRuntime.admitSpawn(state),error=>error.code==='EXPERIMENTAL_BUDGET_INVALID');
  await sessionRuntime.finish(state,1);
  assert.equal((await store.status(group.db,group.scope.id)).observedTokens,0);
});

test('one session overrun halts the other active sessions through the shared registry',async () => {
  const group = await fixture.collective(world,budget(100));
  const first = stateFor({...group,budget:budget(50)});
  const second = stateFor({...group,budget:budget(50)});
  await sessionRuntime.start(first);
  await sessionRuntime.start(second);
  budgetRuntime.markStarted(first);
  budgetRuntime.markStarted(second);
  turn(first,{input_tokens:60,output_tokens:0});
  await first.experimentalBudget.pending;
  await new Promise(resolve=>setTimeout(resolve,350));
  assert.ok(second.budgetStopped);
  await sessionRuntime.finish(first,1);
  await sessionRuntime.finish(second,1);
  const current = await store.status(group.db,group.scope.id);
  assert.equal(current.haltedReason,'observed_session_token_overrun');
  assert.equal(current.observedTokens,60);
});

function runCli(input, executable) {
  return new Promise((resolve,reject) => {
    const child = spawn(process.execPath,[path.join(__dirname,'../bin/genos-agent-runtime.cjs')],{
      env:{...process.env,CODEX_EXECUTABLE:executable,GENOS_DB_BOOTSTRAP_SKIP:'1'},
      windowsHide:true,stdio:['pipe','pipe','pipe']});
    const chunks = [];
    let stderr = '';
    child.stdout.on('data',chunk=>chunks.push(chunk));
    child.stderr.on('data',chunk=>{stderr+=chunk;});
    child.on('error',reject);
    child.on('close',code=>resolve({code,stdout:Buffer.concat(chunks),stderr}));
    child.stdin.end(require('../src/services/runtimeProtocol').encodeMission(input));
  });
}

test('production Codex runtime starts only after reservation and reconciles fixture CLI usage',async () => {
  const group = await fixture.collective(world,budget(50000));
  const executable = path.join(group.directory,'fixture-cli.cjs');
  const marker = path.join(group.directory,'fixture-started.json');
  fs.writeFileSync(executable, `const fs=require('node:fs');
    const Database=require(${JSON.stringify(require.resolve('better-sqlite3'))});
    const db=new Database(process.env.GENOS_DB_PATH,{readonly:true});
    const row=db.prepare("SELECT status,reserved_tokens FROM experimental_model_budget_sessions WHERE scope_id=? ORDER BY rowid DESC LIMIT 1").get(${JSON.stringify(group.scope.id)});
    fs.writeFileSync(${JSON.stringify(marker)},JSON.stringify(row));db.close();
    process.stdin.resume();process.stdin.on('end',()=>{
      for(const event of [{type:'turn.started'},{type:'turn.completed',usage:{input_tokens:20,output_tokens:10,cached_input_tokens:5}}])process.stdout.write(JSON.stringify(event)+'\\n');
    });`);
  const input = fixture.mission(group,group.parentId);
  input.executionPolicyJson = JSON.stringify({allowFileEdits:false,allowedCommands:[]});
  const result = await runCli(input,executable);
  assert.ok(fs.existsSync(marker),result.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(marker,'utf8')),{status:'active',reserved_tokens:50000});
  const decoded = [];
  const remainder = require('../src/services/runtimeProtocol').decodeEvents(result.stdout,event=>decoded.push(event));
  assert.equal(remainder.length,0);
  assert.ok(decoded.some(event=>event.eventType==='EXPERIMENTAL_BUDGET_RECONCILED'),result.stderr);
  assert.equal((await store.status(group.db,group.scope.id)).observedTokens,30);
  // Fixture transport/exit is not evidence that a model ran or a decision was verified.
});
