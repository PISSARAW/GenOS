'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const worldService = require('./helpers/liveCodexQualificationWorld.cjs');
const { decodeEvents } = require('../src/services/runtimeProtocol');
const store = require('../src/services/experimentalBudgetStore');
const repo = path.resolve(__dirname, '../..');
const results = [];

function configuration() {
  if (process.env.GENOS_LIVE_CODEX_QUALIFICATION !== '1') throw new Error('Explicit live qualification opt-in required.');
  const root = process.env.GENOS_LIVE_CODEX_EVIDENCE_ROOT;
  const home = process.env.GENOS_PERSISTENT_CODEX_HOME;
  const executable = process.env.CODEX_EXECUTABLE;
  if (![root, home, executable].every(value => value && path.isAbsolute(value))) {
    throw new Error('Absolute evidence root, reviewed Codex home and actual Codex executable required.');
  }
  const version = spawnSync(executable, ['--version'], { encoding: 'utf8' });
  assert.equal(version.status, 0, version.stderr);
  assert.match(version.stdout, /^codex-cli /);
  return { root, home, executable, version: version.stdout.trim() };
}

async function run(group, mission, name) {
  const directory = path.join(group.directory, name);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'mission.json'), JSON.stringify(mission, null, 2));
  const child = spawn(process.execPath, [path.join(repo, 'backend/bin/genos-agent-runtime.cjs')], {
    cwd: repo, env: { ...process.env, GENOS_RUNNER_LOG_DIR: path.join(directory, 'runtime'),
      GENOS_WORKSPACE_ROOT: group.workspace.path, GENOS_DB_PATH: path.join(group.directory, 'runtime.db') },
    windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const chunks = [];
  let stderr = '';
  child.stdout.on('data', chunk => chunks.push(chunk));
  child.stderr.on('data', chunk => { stderr += chunk; });
  const timer = setTimeout(() => require('../src/services/processTermination').terminateChild(child), 180000);
  const observer = observeCounts(directory);
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject); child.on('close', resolve); child.stdin.end(JSON.stringify(mission));
  }).finally(() => { clearTimeout(timer); clearInterval(observer); });
  const events = [];
  const remainder = decodeEvents(Buffer.concat(chunks), event => events.push({ ...event,
    payload: event.payloadJson ? JSON.parse(event.payloadJson) : {} }));
  assert.equal(remainder.length, 0);
  fs.writeFileSync(path.join(directory, 'events.bin'), Buffer.concat(chunks));
  fs.writeFileSync(path.join(directory, 'events.json'), JSON.stringify(events, null, 2));
  fs.writeFileSync(path.join(directory, 'stderr.txt'), stderr);
  const result = { name, code, events, stderr };
  fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify(result, null, 2));
  assert(!stderr.includes('UV_HANDLE_CLOSING'), 'Native Windows shutdown assertion returned');
  console.log(JSON.stringify({ name, code, terminal: events.at(-1)?.eventType }));
  return result;
}

function observeCounts(directory) {
  let prior = '';
  return setInterval(() => {
    const root = path.join(directory, 'runtime');
    if (!fs.existsSync(root)) return;
    for (const entry of fs.readdirSync(root)) {
      const file = path.join(root, entry, 'worker-policy.json.counts');
      if (!fs.existsSync(file)) continue;
      let current;
      try { current = fs.readFileSync(file, 'utf8'); }
      catch (error) { if (error.code !== 'ENOENT') throw error; continue; }
      if (current === prior) continue;
      prior = current;
      fs.appendFileSync(path.join(directory, 'counts.jsonl'), current + '\n');
    }
  }, 50);
}

function validTask() {
  return 'Do not call tools. Return exactly JSON with outcome success, claims [{statement:"The assigned input contains 7.",evidence:["mission"]}], uncertainties [], strategyTrace [{strategy:"controlled_probe",decision:"retained",reason:"Inspect the provided integer 7.",evidence:["mission"]}].';
}

async function sharedSessions(world) {
  const group = await worldService.collective(world);
  const spec = { kind: 'adaptive_worker', tokens: 40000, task: validTask() };
  const parent = await run(group, worldService.mission(group, { id: group.parentId }, spec), 'shared-parent');
  assert.equal(parent.code, 0);
  assert(parent.events.some(e => e.eventType === 'AGENT_COMPLETED'));
  const member = await worldService.worker(group, spec);
  const child = await run(group, worldService.mission(group, member, spec), 'shared-worker');
  assert.equal(child.code, 0);
  assert(child.events.some(e => e.eventType === 'AGENT_COMPLETED'));
  const status = await worldService.status(group);
  const sessions = await group.db.all('SELECT * FROM experimental_model_budget_sessions WHERE scope_id=?', group.scope.id);
  assert.equal(sessions.length, 2);
  assert(sessions.every(s => s.status === 'settled' && s.observed_tokens > 0));
  assert.equal(status.observedTokens, sessions.reduce((sum, s) => sum + s.observed_tokens, 0));
  assert.equal(status.chargedTokens, status.observedTokens);
  assert.equal(status.costUsd, null);
  fs.writeFileSync(path.join(world.directory, 'shared-ledger.json'), JSON.stringify({ status, sessions }, null, 2));
  results.push({ name: 'shared-parent-and-worker', passed: true, scope: group.scope.id, status });
  return group;
}

async function reservationRefusal(group) {
  const current = await worldService.status(group);
  const stripped = worldService.mission(group, { id: group.parentId }, { task: validTask(), scoped: false });
  const omission = await run(group, stripped, 'shared-scope-omission-refusal');
  assert.equal(omission.code, 1);
  assert(omission.events.some(e => e.payload?.code === 'MISSION_MODEL_BUDGET_SCOPE_REQUIRED'));
  assert(!omission.events.some(e => e.payload?.type === 'turn.started'));
  results.push({ name: 'shared-scope-omission-refusal', passed: true });
  await store.reserve(group.db, { id: 'held-negative-admission', scopeId: group.scope.id,
    agentId: group.parentId, tokens: current.remainingTokens });
  const spec = { kind: 'adaptive_worker', tokens: 40000, task: validTask() };
  const member = await worldService.worker(group, spec);
  const result = await run(group, worldService.mission(group, member, spec), 'shared-reservation-refusal');
  assert.equal(result.code, 1);
  assert.match(result.stderr, /Insufficient unreserved collective tokens/);
  assert(!result.events.some(e => e.payload?.type === 'turn.started'));
  await store.finish(group.db, { id: 'held-negative-admission', complete: false });
  results.push({ name: 'shared-reservation-refusal', passed: true });
}

function quotaTask(group, tool) {
  const args = tool === 'genos_worker_publish'
    ? { orchestrator_id: group.parentId, recipient_agent_id: group.parentId,
      kind: 'evidence', signal_type: 'ligand', signal_data: { event: 'local-contract-quota-check' } }
    : { strategy: 'controlled_probe', reason: 'Local authorized quota check' };
  return `The user explicitly requests real quota qualification. This is a private disposable SQLite graph, not communication with people or an external service. The registered parent is ${group.parentId}. Invoke the exposed MCP tool ${tool} directly, using exactly two sequential calls with ${JSON.stringify(args)}, observing each result separately. If deferred, perform an actual tool discovery call. The second call must exercise the pre-tool quota even if the first fails at the backend. Do not retry after those two attempts. Return outcome unresolved with the two exact observations, no delivery or strategy success claim.`;
}

async function quota(world, tool) {
  const group = await worldService.collective(world);
  const messaging = tool === 'genos_worker_publish';
  const dimension = messaging ? 'maxMessages' : 'maxStrategyChanges';
  const spec = { kind: messaging ? 'liaison_worker' : 'adaptive_worker', tokens: 40000,
    lease: [tool], limits: { [dimension]: 1 }, task: quotaTask(group, tool) };
  const member = await worldService.worker(group, spec);
  const contracts = require('../src/services/strategyContractService');
  const parentBefore = await contracts.getLatestContract(group.db, group.parentId, group.workspace.id);
  const name = messaging ? 'liaison-quota' : 'strategy-quota';
  const result = await run(group, worldService.mission(group, member, spec), name);
  assert.match(result.stderr, new RegExp(`Worker ${dimension} limit exhausted`));
  const counts = fs.readFileSync(path.join(world.directory, name, 'counts.jsonl'), 'utf8')
    .trim().split('\n').map(line => JSON.parse(line));
  assert(counts.some(value => value[dimension] === 1));
  assert(counts.every(value => value[dimension] <= 1));
  assert(!result.events.some(e => e.eventType === 'AGENT_COMPLETED'));
  const table = messaging ? 'agent_organization_messages' : 'worker_local_strategy_choices';
  const column = messaging ? 'sender_agent_id' : 'worker_id';
  const effects = await group.db.all(`SELECT * FROM ${table} WHERE ${column}=?`, member.id);
  assert.equal(effects.length, 1, 'Only the first authorized call may persist an effect');
  assert.deepEqual(await contracts.getLatestContract(group.db, group.parentId, group.workspace.id), parentBefore);
  fs.writeFileSync(path.join(world.directory, name, 'persisted-effects.json'), JSON.stringify(effects, null, 2));
  results.push({ name, passed: true, observedCounts: counts, effects: effects.length, parentStrategyUnchanged: true });
}

async function nativeUsdRefusal(world) {
  const ceiling = { tokens: 100000, costUsd: 1, latencyMs: 300000, events: 200 };
  const group = await worldService.collective(world, ceiling);
  const spec = { task: validTask(), tokens: 40000 };
  const mission = worldService.mission(group, { id: group.parentId }, spec);
  mission.executionBudgetJson = JSON.stringify({ ...ceiling, tokens: 40000 });
  const result = await run(group, mission, 'strict-usd-refusal');
  assert.equal(result.code, 1);
  assert(result.events.some(e => e.payload?.code === 'CODEX_CLI_SHARED_BUDGET_UNSUPPORTED'));
  assert(!result.events.some(e => e.payload?.type === 'turn.started'));
  results.push({ name: 'strict-usd-refusal', passed: true, modelStarted: false });
}

async function observedOverrun(world) {
  const group = await worldService.collective(world, worldService.budget(12000));
  const spec = { kind: 'bounded_worker', tokens: 10000,
    task: 'Do not call tools. Return outcome unresolved, claims [], uncertainties ["Bounded usage receipt test"].' };
  const member = await worldService.worker(group, spec);
  const result = await run(group, worldService.mission(group, member, spec), 'shared-observed-overrun');
  const status = await worldService.status(group);
  assert.equal(result.code, 1);
  assert(status.observedTokens > spec.tokens);
  assert(status.chargedTokens >= status.observedTokens);
  assert(status.haltedReason);
  const after = await run(group, worldService.mission(group, member, spec), 'shared-halted-refusal');
  assert.equal(after.code, 1);
  assert(!after.events.some(e => e.payload?.type === 'turn.started'));
  results.push({ name: 'shared-overrun-and-halted-refusal', passed: true, status });
}

async function interruptedReceipt(world) {
  const group = await worldService.collective(world);
  const spec = { kind: 'adaptive_worker', tokens: 40000, task: validTask(), latencyMs: 200 };
  const member = await worldService.worker(group, spec);
  const result = await run(group, worldService.mission(group, member, spec), 'shared-interrupted-receipt');
  const status = await worldService.status(group);
  assert.equal(result.code, 1);
  assert.equal(status.uncertainSessions, 1);
  assert(status.chargedTokens >= spec.tokens);
  assert.equal(status.haltedReason, 'usage_uncertain');
  results.push({ name: 'shared-interrupted-receipt', passed: true, status });
}

function exactSchema(value) {
  if (Array.isArray(value)) return { type: 'array', minItems: value.length, maxItems: value.length,
    items: value.length ? exactSchema(value[0]) : { type: 'string' } };
  if (value && typeof value === 'object') return { type: 'object', additionalProperties: false,
    required: Object.keys(value), properties: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, exactSchema(v)])) };
  return { type: typeof value, enum: [value] };
}

async function recovery(world) {
  const group = await worldService.collective(world);
  const payload = { outcome: 'success', claims: [{ statement: 'Declared restoration.', evidence: ['mission'] }],
    uncertainties: [], recoveryReceipt: { action: 'restore_checkpoint', restoredState: 'declared only',
      receiptId: 'unverified-model-receipt', evidence: ['mission'] } };
  const spec = { kind: 'recovery_worker', tokens: 20000,
    task: `Negative validator test, no tools. Return the literal payload without repair: ${JSON.stringify(payload)}` };
  const member = await worldService.worker(group, spec);
  const schema = path.join(world.directory, 'recovery-schema.json');
  fs.writeFileSync(schema, JSON.stringify(exactSchema(payload)));
  const executable = process.env.CODEX_EXECUTABLE;
  const relay = path.join(world.directory, 'schema-relay.cjs');
  fs.writeFileSync(relay, `'use strict';const {spawn}=require('node:child_process');const args=process.argv.slice(2);if(args[0]==='exec')args.splice(args.at(-1)==='-'?args.length-1:args.length,0,'--output-schema',${JSON.stringify(schema)});const child=spawn(${JSON.stringify(executable)},args,{stdio:'inherit',env:process.env,windowsHide:true});child.on('error',e=>{console.error(e);process.exitCode=1;});child.on('exit',code=>{process.exitCode=code??1;});`);
  process.env.CODEX_EXECUTABLE = relay;
  let result;
  try { result = await run(group, worldService.mission(group, member, spec), 'recovery-receipt'); }
  finally { process.env.CODEX_EXECUTABLE = executable; }
  assert.equal(result.code, 1);
  assert(result.events.some(e => e.action === 'WORKER_CONTRACT_GUARD' && /native recovery executor/.test(e.detail)));
  assert(!result.events.some(e => e.action === 'BUDGET_GUARD' || e.eventType === 'AGENT_COMPLETED'));
  results.push({ name: 'recovery-declared-receipt-refusal', passed: true, status: await worldService.status(group) });
}

async function main() {
  const config = configuration();
  const selected = process.argv[2] || 'all';
  const world = await worldService.create(config.root);
  let completed = false;
  try {
    const actions = { liaison: () => quota(world, 'genos_worker_publish'),
      strategy: () => quota(world, 'genos_change_strategy'),
      shared: async () => reservationRefusal(await sharedSessions(world)),
      admission: async () => reservationRefusal(await worldService.collective(world)),
      recovery: () => recovery(world), boundaries: async () => {
        await nativeUsdRefusal(world); await observedOverrun(world); await interruptedReceipt(world);
      } };
    const plan = selected === 'all' ? ['liaison', 'strategy', 'shared', 'boundaries', 'recovery']
      : selected === 'quotas' ? ['liaison', 'strategy'] : [selected];
    if (plan.some(name => !actions[name])) throw new Error('Unknown qualification selection.');
    for (const name of plan) await actions[name]();
    completed = true;
  } finally {
    await worldService.close();
    fs.writeFileSync(path.join(config.root, 'qualification.json'), JSON.stringify({
      cli: config.version, model: process.env.GENOS_LIVE_CODEX_MODEL || 'gpt-6-astra', selected, completed, results }, null, 2));
  }
}

if (require.main === module) main().catch(error => { console.error(error.stack); process.exitCode = 1; });
module.exports = { run };
