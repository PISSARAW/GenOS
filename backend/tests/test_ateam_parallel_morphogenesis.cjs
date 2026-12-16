'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const { trial } = require('./helpers/ateamParallelHarness.cjs');
const { assertPolicy } = require('../src/services/aTeam/adaptation/liveMorphogenesisPolicy');
const { maybeReplace } = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const { forClosure } = require('../src/services/aTeam/adaptation/liveMorphogenesisReceipt');
const store = require('../src/services/aTeam/teamRunStore');
const { runDependencyGraph } = require('../src/services/aTeam/execution/dependencyExecutionService');

async function polling() {
  const member = id => ({ workerId: id, subSystem: id, dependsOn: [] });
  const members = [member('consumer'), member('independent')];
  const dispatched = [];
  let time = 0;
  const options = { timeoutMs: 2000, pollMs: 500, now: () => time, sleep: async ms => { time += ms; },
    onTick: async () => ({ statuses: new Map(), deferred: time < 40 ? { workerId: 'consumer', deadline: 40 } : null }) };
  await runDependencyGraph({ plan: { members }, options, launch: async item => dispatched.push([item.workerId, time]) });
  assert.deepEqual(dispatched, [['independent', 0], ['consumer', 40]]);
}

function tick(ctx, time) {
  const statuses = new Map(ctx.observed.statuses);
  statuses.set('independent', 'running');
  return { ...ctx, observed: { ...ctx.observed, statuses }, scheduling: {
    pending: new Set([ctx.target.agentId]), now: () => time, deadline: 1050
  } };
}

async function timeoutAndRestart() {
  const ctx = await fixture.create({ automatic: true, barrierMs: 100 });
  try {
    for (const barrierMs of [-1, 0.1, 30001, '100']) {
      assert.throws(() => assertPolicy({ ...ctx.run.adaptiveMorphogenesis, barrierMs }, ctx.run.members),
        { code: 'ATEAM_LIVE_MORPH_POLICY_INVALID' });
    }
    const first = tick(ctx, 1000);
    await assert.rejects(maybeReplace({ ...first, runnerToken: 'stale' }), { code: 'ATEAM_RUN_LEASE_LOST' });
    assert.equal(await maybeReplace(first), null);
    assert.equal(first.scheduling.deferred.deadline, 1050);
    const reload = () => store.load(ctx.db, ctx.run.teamRunId);
    const resumed = { ...tick(ctx, 1040), run: await reload() };
    assert.equal(await maybeReplace(resumed), null);
    assert.deepEqual(resumed.scheduling.deferred, first.scheduling.deferred);
    const last = { ...tick(ctx, 1050), run: await reload() };
    assert.equal(await maybeReplace(last), null);
    assert.equal(last.scheduling.deferred, undefined);
    const current = await reload();
    assert.equal(current.execution.morphogenesisBarrier.reason, 'mission_deadline');
    assert.equal(await maybeReplace({ ...ctx, run: current }), null);
    assert.equal((await forClosure(ctx.db, current)).passed, false);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents WHERE parent_agent_id=?', ctx.agentId)).n, 2);
  } finally { await ctx.close(); }
}

async function noTrigger() {
  const ctx = await fixture.create({ automatic: true, noDefect: true });
  try {
    const input = tick(ctx, 1010);
    assert.equal(await maybeReplace(input), null);
    assert.equal(input.scheduling.deferred, undefined);
    assert.equal((await store.load(ctx.db, ctx.run.teamRunId)).execution.morphogenesisBarrier, undefined);
  } finally { await ctx.close(); }
}

async function releaseAtLimit(change) {
  const ctx = await fixture.create({ automatic: true, barrierMs: 20 });
  try {
    const first = tick(ctx, 1000);
    await maybeReplace(first);
    const resumed = { ...tick(ctx, change ? 1010 : 1020), run: await store.load(ctx.db, ctx.run.teamRunId) };
    if (change) resumed.observed.verdicts = new Map();
    assert.equal(await maybeReplace(resumed), null);
    assert.equal(resumed.scheduling.deferred, undefined);
    const current = await store.load(ctx.db, ctx.run.teamRunId);
    const barrier = current.execution.morphogenesisBarrier;
    assert.equal(barrier.decision, 'RELEASED');
    assert.equal(barrier.reason, change ? 'eligibility_changed' : 'barrier_timeout');
    assert.equal(await maybeReplace({ ...ctx, run: current }), null);
    assert.equal(current.execution.liveMorphogenesis.status, 'WATCHING');
  } finally { await ctx.close(); }
}

async function compare() {
  const control = await trial(0);
  const candidate = await trial(15000);
  console.log(JSON.stringify({ control, candidate }));
  assert.equal(control.reason, 'barrier_disabled');
  assert.equal(control.original, true);
  assert.equal(control.parallelAtConsumerLaunch, true);
  assert.equal(control.transitionVerified, false);
  assert.equal(candidate.reason, 'quiescence_observed');
  assert.equal(candidate.original, false);
  assert.equal(candidate.parallelAtConsumerLaunch, false);
  assert.equal(candidate.transitionVerified, true);
  assert.ok(control.exact && candidate.exact);
  for (const result of [control, candidate]) {
    assert.equal(result.closure, 'COMPLETED');
    assert.equal(result.quality, true);
    assert.deepEqual(result.rejected, []);
  }
}

async function main() {
  await polling();
  await timeoutAndRestart();
  await noTrigger();
  await releaseAtLimit(false);
  await releaseAtLimit(true);
  await compare();
  console.log('Parallel A-Team scheduling, four processes per arm and native MORPH receipt PASS.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
