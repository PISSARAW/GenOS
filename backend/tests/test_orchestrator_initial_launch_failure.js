'use strict';
const assert = require('node:assert/strict');
const initial = require('../src/services/aTeam/execution/initialWorkerLaunch');
const { spawn } = require('node:child_process');
const { open } = require('sqlite');
const sqlite3 = require('sqlite3');
const runtime = require('../src/services/aTeam/aTeamRuntime');
const runs = require('../src/services/aTeam/teamRunStore');
const graphs = require('../src/services/aTeam/workGraph/workGraphStore');
const attempt = require('../src/services/aTeam/execution/dispatchAttemptService');
const state = require('../src/services/agentOrchestrationState');
const notices = [];
const originalEmit = state.emit;
state.emit = (...args) => { notices.push(args); };

async function joinsBeforeRejecting(synchronous) {
  let release;
  const sibling = new Promise(resolve => { release = resolve; });
  let settled = false, failure;
  const pending = initial.launch({ context: { request: {} }, members: [{ workerId: 'slow' }, { workerId: 'bad' }],
    launchWorker: ({ member }) => {
      if (member.workerId === 'bad') {
        if (synchronous) throw Error('worker failed');
        return Promise.reject(Error('worker failed'));
      }
      return sibling.then(() => ({ workerId: member.workerId }));
    } }).then(() => { settled = true; }, error => { settled = true; failure = error; });
  await new Promise(setImmediate);
  const rejectedBeforeSibling = settled;
  release();
  await pending;
  assert.equal(rejectedBeforeSibling, false, 'a failed launch must join its sibling before parent cleanup');
  assert.equal(failure.code, 'A_TEAM_INITIAL_WORKER_FAILED');
  assert.equal(failure.failures[0].workerId, 'bad');
}

async function begin(db, name) {
  const canonical = await runtime.createRun({ db, missionId: name, idempotencyKey: name,
    goal: 'Observe failed initial workers', status: 'READY', phase: 'PREBRIEF',
    members: [{ subSystem: 'bad', role: 'writer' }, { subSystem: 'slow', role: 'writer' },
      { subSystem: 'dependent', role: 'reader', dependsOn: ['bad', 'slow'] }] });
  const active = await runtime.transitionRun({ db, teamRunId: canonical.run.teamRunId,
    revision: canonical.run.revision, patch: { status: 'RUNNING', phase: 'EXECUTION' } });
  const lease = await runtime.claimExecution({ db, teamRunId: active.teamRunId });
  return { run: lease.run, input: { db, teamRunId: active.teamRunId, token: lease.token,
    orchestratorId: name } };
}

function executeChild(member, order) {
  const bad = member.subSystem === 'bad';
  const child = spawn(process.execPath, ['-e', bad ? 'process.exit(7)' : 'setTimeout(()=>process.exit(0),100)']);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => {
      order.push(member.subSystem);
      if (code) reject(Error('Actual child exited with code ' + code));
      else resolve({ workerId: member.workerId });
    });
  });
}

async function persistsFailureAfterChildren(db) {
  const { run, input } = await begin(db, 'real-children');
  const order = [];
  await assert.rejects(attempt.run(input, () => initial.launch({ db, context: { request: {} },
    members: run.members.filter(member => member.subSystem !== 'dependent'),
    launchWorker: ({ member }) => executeChild(member, order) })), error => {
    assert.equal(error.code, 'A_TEAM_INITIAL_WORKER_FAILED');
    assert.deepEqual(order, ['bad', 'slow'], 'the sibling exits before cleanup rejects the parent');
    return true;
  });
  const saved = await runs.load(db, run.teamRunId);
  assert.equal(saved.status, 'FAILED');
  assert.equal(saved.phase, 'DEBRIEF');
  assert.equal(saved.execution.runnerLease, null);
  assert.equal(saved.execution.integration.accepted, false);
  assert.equal(saved.execution.integration.completion.success, false);
  const graph = await graphs.load(db, saved.workGraphId);
  assert.equal(graph.status, 'FAILED');
  assert.equal(graph.nodes.find(node => node.domain === 'bad').status, 'FAILED');
  assert.equal(graph.nodes.find(node => node.domain === 'dependent').status, 'BLOCKED');
}

async function guardsOwnershipAndSuccess(db) {
  const { run, input } = await begin(db, 'lease-guard');
  const original = Error('initial launch failed');
  await assert.rejects(attempt.run({ ...input, token: 'foreign-token' }, async () => { throw original; }), error => {
    assert.equal(error, original);
    assert.equal(error.cleanupFailures[0].code, 'ATEAM_RUN_LEASE_LOST');
    return true;
  });
  const unchanged = await runs.load(db, run.teamRunId);
  assert.equal(unchanged.status, 'RUNNING');
  assert.equal(unchanged.execution.runnerLease.token, input.token);
  assert.equal(await attempt.run(input, async () => 'started'), 'started');
  assert.equal((await runs.load(db, run.teamRunId)).execution.runnerLease.token, input.token,
    'a successful background launch must retain the runner lease');
  await runtime.releaseExecution(input);
  const renewal = await begin(db, 'lease-renewal');
  await runs.update({ db, teamRunId: renewal.run.teamRunId, revision: renewal.run.revision,
    patch: { execution: { ...renewal.run.execution, runnerLease: {
      ...renewal.run.execution.runnerLease, expiresAt: new Date(Date.now() + 60000).toISOString() } } } });
  await assert.rejects(attempt.run(renewal.input, async () => { throw Error('after renewal'); }), error => {
    assert.equal(error.cleanupFailures, undefined, 'lease renewal revision must be used for closure');
    return true;
  });
  assert.equal((await runs.load(db, renewal.run.teamRunId)).status, 'FAILED');
}

async function rollbackAndPreserveTerminal(db) {
  const { run, input } = await begin(db, 'rollback');
  const prior = await graphs.load(db, run.workGraphId);
  const transition = runtime.transitionRun;
  runtime.transitionRun = async () => { throw Error('injected persistence failure'); };
  try {
    await assert.rejects(attempt.run(input, async () => { throw Error('worker failed'); }), error => {
      assert.match(error.cleanupFailures[0].message, /injected persistence failure/);
      return true;
    });
  } finally { runtime.transitionRun = transition; }
  assert.deepEqual(await graphs.load(db, run.workGraphId), prior, 'graph changes must roll back with failed run persistence');
  const terminal = await begin(db, 'already-terminal');
  await runtime.transitionRun({ db, teamRunId: terminal.run.teamRunId, revision: terminal.run.revision,
    patch: { status: 'FAILED', phase: 'DEBRIEF', execution: {
      ...terminal.run.execution, originalReason: 'preserve this diagnosis' } } });
  await assert.rejects(attempt.run(terminal.input, async () => { throw Error('late error'); }), /late error/);
  assert.equal((await runs.load(db, terminal.run.teamRunId)).execution.originalReason, 'preserve this diagnosis');
}

async function main() {
  await joinsBeforeRejecting(false);
  await joinsBeforeRejecting(true);
  await assert.rejects(initial.launch({ context: { request: {} }, members: [{ workerId: 'one' }, { workerId: 'two' }],
    launchWorker: () => { throw Error('both fail'); } }), error => {
    assert.deepEqual(error.failures.map(item => item.workerId), ['one', 'two']);
    return true;
  });
  const db = await open({ filename: ':memory:', driver: sqlite3.Database });
  try {
    await persistsFailureAfterChildren(db);
    await guardsOwnershipAndSuccess(db);
    await rollbackAndPreserveTerminal(db);
    assert.ok(notices.some(args => args[1] === 'A_TEAM_CLOSURE_FAILED'), 'cleanup failures stay visible');
  } finally { await db.close(); state.emit = originalEmit; }
  console.log('Initial launch failure: sibling join, actual processes, durable closure, lease guard and rollback passed.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
