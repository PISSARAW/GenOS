'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const contract = require('../src/services/experimentalBudgetContract');
const store = require('../src/services/experimentalBudgetStore');
const service = require('../src/services/experimentalModelBudget');
const guard = require('../bin/codex-cli-shared-budget.cjs');
let world;
const budget = tokens => ({ accountingMode: contract.MODE, costUsd: null,
  tokens, latencyMs: 60000, events: 100 });
const invalid = error => error.code === 'EXPERIMENTAL_BUDGET_INVALID';
test.before(async () => { world = await fixture.create(); });
test.after(async () => { if (world) await fixture.close(world); });

test('explicit unknown USD survives normalization and worker allocation', () => {
  const normalized = require('../src/services/budgetCoherenceService').normalizeMissionBudget(budget(100));
  assert.equal(normalized.costUsd, null);
  assert.equal(normalized.accountingMode, contract.MODE);
  const child = require('../src/services/workerBudgetAllocationService').buildExecutionBudget({
    executionBudget: normalized, assignedTokens: 50, index: 0, assignmentCount: 2 });
  assert.equal(child.costUsd, null);
  assert.throws(() => contract.validateBudget({ ...budget(100), costUsd: 1 }), invalid);
  assert.throws(() => require('../src/services/budgetCoherenceService').normalizeMissionBudget({
    ...budget(100),accountingMode:'experimental_typo'}),invalid);
  assert.equal(require('../src/services/budgetCoherenceService').normalizeMissionBudget({tokens:100}).costUsd, 1);
  const nativeBudget = require('../src/services/strategyExecutionService').normalizedBudget({
    ...budget(0),deterministic:true});
  assert.equal(nativeBudget.tokens,0);
  assert.equal(nativeBudget.costUsd,null);
  assert.throws(() => contract.validateBudget(nativeBudget),invalid);
});

test('cached input counts toward experimental resources, separate from billable tokens', () => {
  assert.deepEqual(contract.usageOf({input_tokens:100,output_tokens:20,cached_input_tokens:80}),
    {inputTokens:100,outputTokens:20,cachedInputTokens:80,tokens:120,billableTokens:40});
  assert.equal(contract.usageOf({input_tokens:1,output_tokens:2,cached_input_tokens:3}), null);
  assert.equal(contract.usageOf({input_tokens:1}), null);
});

test('Codex experimental guard verifies native parent and persisted scope', async () => {
  const group = await fixture.collective(world, budget(100));
  await guard.assertSupported(fixture.mission(group, group.parentId));
  const forged = fixture.mission(group, group.parentId);
  forged.modelBudgetScopeJson = JSON.stringify({...group.scope,tokens:1000});
  await assert.rejects(guard.assertSupported(forged), invalid);
  assert.equal((await store.status(group.db, group.scope.id)).costUsd, null);
  const normalizedMission = {agentId:group.parentId,missionId:group.missionId,
    modelBudgetScope:group.scope,executionBudget:budget(50)};
  await service.bindParent({db:group.db,agentId:group.parentId,normalizedMission,
    normalizedExecutionBudget:budget(50)});
  assert.equal((await store.status(group.db,group.scope.id)).tokens,100);
});

test('budget modes cannot be switched to escape a persisted parent envelope',async () => {
  const group = await fixture.collective(world,budget(100));
  const scopes = require('../src/services/missionModelBudgetScope');
  await assert.rejects(scopes.bindTeamScope({db:group.db,orchestratorAgentId:group.parentId,
    missionId:group.missionId,teamRunId:randomUUID(),budget:{costUsd:1,tokens:100}}),invalid);
  const monetary = await fixture.collective(world,{costUsd:1,tokens:100,latencyMs:60000});
  await assert.rejects(service.bindTeamScope({db:monetary.db,orchestratorAgentId:monetary.parentId,
    missionId:monetary.missionId,budget:budget(100)}),invalid);
});

test('parent and workers share one deadline, inherited scope cannot be replaced', async () => {
  const group = await fixture.collective(world, budget(100));
  const agentId = await fixture.child(group);
  const normalizedMission = {agentId,orchestratorAgentId:group.parentId,missionId:group.missionId,
    executionBudget:{tokens:50}};
  await service.inherit({db:group.db,normalizedMission});
  await require('../src/services/missionModelBudgetScope').bindParent({db:group.db,
    agentId,normalizedMission,dispatchedAgent:{execution_mode:'worker'}});
  assert.equal(normalizedMission.modelBudgetScope.deadlineAt, group.scope.deadlineAt);
  assert.equal(normalizedMission.executionBudget.costUsd, null);
  const wrong = {...normalizedMission,modelBudgetScope:{...group.scope,id:'forged'}};
  await assert.rejects(service.inherit({db:group.db,normalizedMission:wrong}), invalid);
});

test('retry cannot reset the original deadline or resize the mission envelope', async () => {
  const group = await fixture.collective(world, budget(100));
  const again = await service.bindTeamScope({db:group.db,orchestratorAgentId:group.parentId,
    missionId:group.missionId,budget:{...budget(100),latencyMs:999999}});
  assert.equal(again.deadlineAt, group.scope.deadlineAt);
  await assert.rejects(service.bindTeamScope({db:group.db,orchestratorAgentId:group.parentId,
    missionId:group.missionId,budget:budget(200)}), invalid);
});

test('parallel reservations are atomic and unsettled reservations remain charged', async () => {
  const group = await fixture.collective(world, budget(100));
  const inputs = [0,1].map(() => ({id:randomUUID(),scopeId:group.scope.id,agentId:group.parentId,tokens:60}));
  const results = await Promise.allSettled(inputs.map(input => store.reserve(group.db,input)));
  assert.equal(results.filter(result => result.status === 'fulfilled').length,1);
  const status = await store.status(group.db,group.scope.id);
  assert.equal(status.chargedTokens,60);
  assert.equal(status.remainingTokens,40);
});

function reserveProcess(mission) {
  return new Promise((resolve,reject) => {
    const child = spawn(process.execPath,[path.join(__dirname,'helpers/experimentalBudgetReservationChild.cjs')],{
      env:process.env,windowsHide:true,stdio:['pipe','pipe','pipe']});
    let stdout = '';
    let stderr = '';
    child.stdout.on('data',chunk => {stdout += chunk;});
    child.stderr.on('data',chunk => {stderr += chunk;});
    child.on('error',reject);
    child.on('close',code => code === 0 ? resolve(JSON.parse(stdout)) : reject(Error(stderr)));
    child.stdin.end(JSON.stringify(mission));
  });
}

test('independent worker processes cannot reserve the same remaining tokens', async () => {
  const group = await fixture.collective(world, budget(100));
  const agents = await Promise.all([fixture.child(group),fixture.child(group)]);
  const results = await Promise.all(agents.map(id => {
    const mission = fixture.mission(group,id);
    mission.executionBudgetJson = JSON.stringify(budget(60));
    return reserveProcess(mission);
  }));
  assert.equal(results.filter(result => result.status === 'reserved').length,1);
  assert.equal((await store.status(group.db,group.scope.id)).chargedTokens,60);
});

async function active(group, tokens) {
  const id = randomUUID();
  await store.reserve(group.db,{id,scopeId:group.scope.id,agentId:group.parentId,tokens});
  await store.markStarted(group.db,id);
  return id;
}

test('measured settlement returns unused quota and preserves cached token detail', async () => {
  const group = await fixture.collective(world,budget(100));
  const id = await active(group,80);
  const usage = contract.usageOf({input_tokens:20,output_tokens:10,cached_input_tokens:15});
  await store.observe(group.db,{id,usage,sequence:1});
  await store.observe(group.db,{id,usage,sequence:1});
  const result = await store.finish(group.db,{id,complete:true});
  assert.equal(result.observedTokens,30);
  assert.equal(result.remainingTokens,70);
  assert.equal(result.cachedInputTokens,15);
  assert.equal(result.costStatus,'unknown');
});

test('lost receipt retains the reservation and stops further collective admission', async () => {
  const group = await fixture.collective(world,budget(100));
  const id = await active(group,80);
  const result = await store.finish(group.db,{id,complete:false});
  assert.equal(result.chargedTokens,80);
  assert.equal(result.uncertainSessions,1);
  await assert.rejects(store.reserve(group.db,{id:randomUUID(),scopeId:group.scope.id,
    agentId:group.parentId,tokens:10}),invalid);
});

test('observed overruns are preserved instead of capped to the reservation', async () => {
  const group = await fixture.collective(world,budget(100));
  const id = await active(group,80);
  const result = await store.observe(group.db,{id,sequence:1,
    usage:contract.usageOf({input_tokens:100,output_tokens:20})});
  assert.equal(result.overrunTokens,20);
  assert.equal(result.observedTokens,120);
  assert.equal(result.haltedReason,'observed_token_overrun');
  await assert.rejects(guard.assertSupported(fixture.mission(group,group.parentId)),invalid);
});

test('expired deadline denies Codex admission before a session is reserved', async () => {
  const group = await fixture.collective(world,budget(100));
  await group.db.run('UPDATE experimental_model_budget_scopes SET deadline_at=? WHERE id=?',Date.now()-1,group.scope.id);
  group.scope = store.scopeOf(await store.rowFor(group.db,group.scope.id));
  await assert.rejects(guard.assertSupported(fixture.mission(group,group.parentId)),invalid);
  assert.equal((await store.status(group.db,group.scope.id)).chargedTokens,0);
});
