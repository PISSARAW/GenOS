'use strict';

const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const fixture = require('./ateamLiveMorphogenesisFixture.cjs');
const store = require('../../src/services/aTeam/teamRunStore');
const { executeTeamRun } = require('../../src/services/aTeam/execution/teamExecutionService');
const receipts = require('../../src/services/aTeam/adaptation/liveMorphogenesisReceipt');

function actor(ctx, member) {
  const current = ctx.actors.find(item => item.agentId === member.workerId);
  if (current) return current;
  assert.equal(member.memberId, 'intermediate');
  return { ...fixture.mission(ctx, { id: member.workerId, role: member.role, kind: member.workerKind,
    quality: ctx.quality, lease: ctx.lease }), prompt: member.mission };
}

function spawnTask(state, member) {
  const child = fork(require.resolve('./ateamParallelProcess.cjs'), [], {
    env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH }, execArgv: [], windowsHide: true
  });
  const task = { child, member, started: performance.now() };
  state.tasks.set(member.memberId, task);
  child.once('message', result => { task.result = result; });
  child.once('error', error => { state.error = error; });
  child.once('exit', code => {
    if (code !== 0 || !task.result) state.error = new Error('Child execution failed: ' + member.memberId);
    task.ended = performance.now();
  });
  return task;
}

function send(state, task) {
  const { member } = task;
  const inputs = {};
  for (const id of member.dependsOn) {
    const upstream = state.tasks.get(id);
    assert.ok(upstream.published);
    assert.ok(member.handoffContext.some(h => h.producer.agentId === upstream.member.workerId));
    inputs[id] = upstream.result.value;
  }
  task.child.send({ workerId: member.workerId, memberId: member.memberId, inputs, mission: member.mission });
}

async function launch(state, member) {
  const { ctx, tasks } = state;
  assert.ok(!tasks.has(member.memberId), 'Each logical role starts once');
  const worker = actor(ctx, member);
  const executionRun = await fixture.startWorker(ctx, worker);
  await assert.rejects(require('../../src/services/missionEnvelopeAuthority').assertCompletedRunEvidence(ctx.db,
    { agentId: worker.agentId, runId: executionRun.id }), { code: 'EXECUTION_AUTHORITY_COMPLETION_NOT_SEALED' });
  const task = spawnTask(state, member);
  Object.assign(task, { executionRun, worker });
  await ctx.db.run("UPDATE agents SET status='running',runtime_pid=? WHERE id=?", task.child.pid, member.workerId);
  if (member.dependsOn.length) return send(state, task);
  if (tasks.has('independent') && tasks.has('author')) send(state, tasks.get('author'));
}

async function publish(state, task) {
  const { member, worker, executionRun, result } = task;
  assert.equal(result.workerId, member.workerId);
  assert.equal(result.pid, task.child.pid);
  const handoffs = member.handoffContext.map(({ handoffId, digest, version }) => ({
    handoffId, digest, version, passed: true, evidenceRefs: ['test://source']
  }));
  const saved = await fixture.finishWorker(state.ctx, worker, { executionRun, options: {
    automatic: true, noDefect: member.memberId !== 'author', body: result.body, handoffs, processResult: result
  } });
  task.published = true;
  task.tokens = saved.tokens;
  if (member.memberId === 'author') {
    // The same delayed independent computation runs in both arms.
    state.timer = setTimeout(() => send(state, state.tasks.get('independent')), 1200);
  }
}

async function observe(state) {
  if (state.error) throw state.error;
  for (const task of state.tasks.values()) {
    if (task.ended && !task.published) await publish(state, task);
  }
}

async function measure(state, elapsedMs, closure) {
  const { ctx, tasks } = state;
  const run = await store.load(ctx.db, ctx.run.teamRunId);
  const barrier = run.execution.morphogenesisBarrier;
  const live = run.execution.liveMorphogenesis;
  const records = [...tasks.values()];
  assert.equal(new Set(records.map(t => t.result.pid)).size, 4);
  assert.ok(records.every(t => t.published));
  assert.ok(tasks.get('author').ended > tasks.get('independent').started);
  const consumer = tasks.get('intermediate');
  const parallel = tasks.get('independent');
  const verified = await receipts.forClosure(ctx.db, run);
  const original = consumer.member.workerId === ctx.target.agentId;
  assert.equal(consumer.result.replacement, !original);
  const transitions = await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots');
  assert.equal(transitions.n, original ? 0 : 1);
  if (!original) assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM strategy_execution_runs WHERE agent_id=?',
    ctx.target.agentId)).n, 0);
  return { decision: barrier?.decision, reason: barrier?.reason, status: live.status, original,
    transitionVerified: live.status === 'COMMITTED' && verified.passed, closure: closure.status,
    rejected: closure.completionInput.invariants.filter(item => !item.passed).map(item => item.id),
    quality: closure.finalQuality.passed || closure.finalQuality.reason,
    parallelAtConsumerLaunch: consumer.started < parallel.ended, pids: records.map(t => t.result.pid),
    value: tasks.get('final').result.value, exact: tasks.get('final').result.value === 58,
    elapsedMs: Math.round(elapsedMs), waitMs: barrier.decidedAt - barrier.startedAt,
    workerCpuMicros: records.reduce((n, t) => n + t.result.cpuMicros, 0),
    syntheticTokens: records.reduce((n, t) => n + t.tokens, 0) };
}

async function trial(barrierMs) {
  const ctx = await fixture.create({ automatic: true, kind: 'bounded_worker', parallel: true,
    requireTransition: false, barrierMs });
  const state = { ctx, tasks: new Map() };
  const start = performance.now();
  try {
    const closure = await executeTeamRun({ db: ctx.db, teamRunId: ctx.run.teamRunId, runnerToken: ctx.runnerToken,
      plan: { members: ctx.run.members }, launch: member => launch(state, member),
      onBlocked: async (member, reason) => { throw state.error || Error(JSON.stringify({ id: member.memberId, reason })); },
      options: { timeoutMs: 120000, pollMs: 40, onTick: () => observe(state) } });
    return await measure(state, performance.now() - start, closure);
  } finally {
    clearTimeout(state.timer);
    for (const task of state.tasks.values()) if (!task.ended) task.child.kill();
    await ctx.close();
  }
}

module.exports = { trial };
