'use strict';

process.env.GENOS_DB_PATH = ':memory:';
process.env.GENOS_ADMIN_PASSWORD = 'native-lifecycle-test-only-password';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-native-lifecycle-'));
const { method, scoped, missionFor, fixtures } = require('./helpers/nativeWorkerFixtures');
const { KINDS } = require('../src/services/agents/workerKindService');
const state = require('../src/services/agentOrchestrationState');
const strategy = require('../src/services/strategyExecutionService');
const evidence = require('../src/services/agentEvidenceService');
const statuses = [];
const events = [];
const writes = [];
const roundEvents = [];
let haltEvidence = false;
state.updateAgent = async (_id, status) => { statuses.push(status); return true; };
state.emit = (...args) => {
  const [, eventType, , , payload] = args;
  const event = { eventType, payload };
  events.push(event);
  return event;
};
evidence.recordWorkerEvidence = (_mission, event) => writes.push(`memory:${event.eventType}`);
strategy.recordExecutionEvent = async (_db, _agentId, event) => {
  writes.push(`database:${event.eventType}`);
  return { halt: haltEvidence && event.eventType === 'EVIDENCE_REPORT', reason: 'test guard' };
};
// The regulatory supervisor is exercised with SQLite and real workers by the regulation probe.
require('../src/services/regulation/regulatorySupervisorService').ensureFunctional = async () => ({ recovered: false });
// Execution authority is covered by integration tests with sealed SQLite runs.
require('../src/services/missionEnvelopeAuthority').assertRun = async () => ({ status: 'authorized' });
const rounds = require('../src/services/agentRoundService');
rounds.advanceAutonomousRound = async (_mission, event) => { roundEvents.push(event.eventType); };
const { runDeterministicWorker } = require('../src/services/agents/deterministicWorkerRuntime');
const legacyDatabase = { get: async () => undefined };

function reset() {
  events.length = 0;
  statuses.length = 0;
  writes.length = 0;
}

async function verifyAllKindStops() {
  const inputs = fixtures(workspace);
  assert.deepEqual(Object.keys(inputs).sort(), Object.keys(KINDS).sort());
  for (const kind of Object.keys(KINDS)) {
    const mission = missionFor(kind, inputs[kind], workspace);
    reset();
    state.cancelledStarts.add(mission.agentId);
    try {
      const cancelled = await runDeterministicWorker(legacyDatabase, mission, { id: `cancel-${kind}` });
      assert.equal(cancelled.code, 'MISSION_CANCELLED', kind);
      assert.deepEqual(statuses, ['terminated'], kind);
      assert.equal(events.some(event => event.eventType === 'AGENT_COMPLETED'), false, kind);
    } finally { state.cancelledStarts.delete(mission.agentId); }
    reset();
    const expired = await runDeterministicWorker(legacyDatabase,
      { ...mission, executionDeadlineAt: Date.now() - 1 }, { id: `expired-${kind}` });
    assert.equal(expired.code, 'WORKER_DEADLINE_EXCEEDED', kind);
    assert.equal(events.some(event => event.eventType === 'DETERMINISTIC_WORKER_STARTED'), false, kind);
    assert.equal(events.some(event => event.eventType === 'AGENT_COMPLETED'), false, kind);
  }
}

async function main() {
  await verifyAllKindStops();
  reset();
  roundEvents.length = 0;
  const mission = missionFor('bounded_worker', scoped, workspace);
  const run = { id: 'native-run' };
  const passed = await runDeterministicWorker(legacyDatabase, mission, run);
  assert.equal(passed.started, true, JSON.stringify(passed));
  assert.deepEqual(statuses, ['running', 'completed']);
  assert.deepEqual(events.map((item) => item.eventType), ['DETERMINISTIC_WORKER_STARTED', 'EVIDENCE_REPORT', 'AGENT_COMPLETED']);
  assert.equal(events[2].payload.usage.tokens, 0);
  assert.ok(writes.indexOf('database:EVIDENCE_REPORT') < writes.indexOf('database:AGENT_COMPLETED'));
  assert.deepEqual(roundEvents, ['AGENT_COMPLETED']);
  reset();
  haltEvidence = true;
  const halted = await runDeterministicWorker(legacyDatabase, mission, run);
  assert.equal(halted.code, 'WORKER_EXECUTION_HALTED');
  assert.equal(events.some((item) => item.eventType === 'AGENT_COMPLETED'), false);
  assert.equal(statuses.at(-1), 'error');
  haltEvidence = false;
  reset();
  state.cancelledStarts.add(mission.agentId);
  const cancelled = await runDeterministicWorker(legacyDatabase, mission, run);
  state.cancelledStarts.delete(mission.agentId);
  assert.equal(cancelled.code, 'MISSION_CANCELLED');
  assert.deepEqual(statuses, ['terminated']);
  reset();
  const expired = { ...mission, workerContract: { ...mission.workerContract, resources: { ...mission.workerContract.resources, maxTimeMs: 0 } } };
  assert.equal((await runDeterministicWorker(legacyDatabase, expired, run)).code, 'WORKER_DEADLINE_EXCEEDED');
  assert.equal(events.some((item) => item.eventType === 'DETERMINISTIC_WORKER_STARTED'), false);
  reset();
  const absoluteExpired = { ...mission, timeoutMs: 300000, executionDeadlineAt: Date.now() - 1 };
  assert.equal((await runDeterministicWorker(legacyDatabase, absoluteExpired, run)).code, 'WORKER_DEADLINE_EXCEEDED');
  assert.equal(events.some((item) => item.eventType === 'DETERMINISTIC_WORKER_STARTED'), false);
  const native = require('../src/services/agents/workerNativeLifecycle');
  const future = Date.now() + 30000;
  assert.equal(native.executionContext(legacyDatabase, { ...mission, executionDeadlineAt: future }).deadline, future);
  assert.throws(() => native.executionContext(legacyDatabase, { ...mission, executionDeadlineAt: 'invalid' }), { code: 'WORKER_DEADLINE_INVALID' });
  assert.deepEqual(await require('../src/services/workerPreparationDetails').resolveRoute({ db: {}, parent: {}, assignment: { workerKind: mission.workerKind, methodContract: scoped }, mission: {} }), {});
  reset();
  const altered = { ...mission, methodContract: method('scoped_procedure', { procedure: {
    version: 1, methodId: 'subset_sum', parameters: { values: [1], target: 1 }
  } }) };
  assert.equal((await runDeterministicWorker(legacyDatabase, altered, run)).code, 'WORKER_METHOD_MISMATCH');
  assert.equal(events.some((item) => item.eventType === 'AGENT_COMPLETED'), false);
  console.log('Native lifecycle: evidence persistence, guard halt, cancellation, immutable input and zero usage PASS');
}

function cleanup() {
  if (path.dirname(workspace) !== path.resolve(os.tmpdir())
      || !path.basename(workspace).startsWith('genos-native-lifecycle-')) {
    throw new Error('Refusing cleanup outside the isolated lifecycle fixture.');
  }
  fs.rmSync(workspace, { recursive: true, force: true });
}

main().catch((failure) => { console.error(failure); process.exitCode = 1; }).finally(cleanup);
