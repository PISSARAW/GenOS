'use strict';

const assert = require('node:assert/strict');
const { openDatabase } = require('./helpers/biologyDatabase');
const { buildTokenPlan } = require('../src/services/autonomousOrchestrationService/tokenPlanner');
const { buildTokenPolicyView } = require('../src/services/autonomousOrchestrationService/views');
const { applyWorkerBudget } = require('../src/services/aTeamDispatchBudgetService');
const { bindDispatchAssignments } = require('../src/services/morphogenesis/morphogenesisMissionBinding');
const { selectSurvivors } = require('../src/services/tokenAllocationService');
const registration = require('../src/services/agentRuntimeAdapter/missionWorkersEpochRegistration');
const runtime = require('../src/services/agentOrchestrationState');
const recovery = require('../src/services/morphogenesis/morphogenesisEpochRecovery');
const capacity = require('../src/services/morphogenesis/epochCapacity');
const { createMorphogenesisEpochCoordinator } = require('../src/services/morphogenesis/morphogenesisEpochCoordinator');
const adaptive = { adaptive: true };
const bounded = 'bounded_worker';
const formal = 'formal_worker';
const verifier = 'verifier_worker';
const parent = 'capacity-parent';

function planFor(kinds, options = {}) {
  const workers = kinds.map(workerKind => ({ workerKind, role: workerKind }));
  const budget = { tokens: 500000, morphogenesisPolicy: adaptive, ...options };
  const plan = buildTokenPlan(budget, {}, workers);
  const tokenPolicy = buildTokenPolicyView({}, plan);
  return { tokenPolicy, dispatchWorkers: plan.dispatchWorkers };
}

function conserved(policy) {
  const { initial, continuation, workerPool, recoveryPool, epochPreflight } = policy.rounds;
  assert.equal(workerPool, initial.pool + continuation.pool + recoveryPool);
  assert.equal(policy.total, workerPool + policy.orchestratorReserveTokens);
  assert.equal(epochPreflight.continuationTokens, continuation.pool);
  assert.equal(epochPreflight.recoveryTokens, recoveryPool);
  assert.equal(continuation.workerTokens.reduce((a, b) => a + b, 0), continuation.pool);
  assert.ok(continuation.workerTokens.every(tokens => tokens >= policy.minimumWorkerTokens));
}

function compareProfiles() {
  for (const tokens of [500000, 1000000]) {
    for (const kind of [bounded, 'synthesis_worker', formal, 'scout_cell', 'sub_orchestrator', verifier]) {
      const { tokenPolicy, dispatchWorkers } = planFor([bounded, kind], { tokens });
      assert.equal(tokenPolicy.rounds.epochPreflight.canFundEpoch, true);
      applyWorkerBudget(tokenPolicy, dispatchWorkers);
      const { epochPreflight: report } = tokenPolicy.rounds;
      assert.equal(tokenPolicy.admission.valid, true);
      assert.equal(report.canFundEpoch, true);
      assert.equal(report.firstEpochWorkers, 1);
      assert.equal(report.continuationTokens, 12000);
      assert.equal(report.minimumTokens, 8000);
      assert.equal(report.reason, null);
      conserved(tokenPolicy);
    }
  }
}

function refusals() {
  const cases = [
    [planFor([formal, 'scout_cell']), 'no_profile_meets_minimum_tranche'],
    [planFor([verifier, formal]), 'no_profile_meets_minimum_tranche'],
    [planFor([bounded, formal], { tokens: 30000, workerShare: 0.5 }), 'budget_below_minimum_tranche'],
    [planFor([bounded, formal], { morphogenesisPolicy: { ...adaptive, maxEpochs: 0 } }), 'epoch_limit_reached']
  ];
  for (const [{ tokenPolicy }, reason] of cases) {
    const report = tokenPolicy.rounds.epochPreflight;
    assert.equal(tokenPolicy.admission.valid, true);
    assert.equal(report.canFundEpoch, false);
    assert.equal(report.reason, reason);
    assert.equal(report.continuationTokens, 0);
    assert.equal(tokenPolicy.rounds.continuation.survivorCount, 0);
    conserved(tokenPolicy);
  }
}

function rebindAndReport() {
  const plan = planFor([formal, bounded]);
  const bound = bindDispatchAssignments(plan, [plan.dispatchWorkers[0]]);
  const events = [];
  const emit = runtime.emit;
  runtime.emit = (...args) => events.push(args);
  try { registration.emitEpochPreflight({ agentId: parent, autonomyPlan: plan }, bound); }
  finally { runtime.emit = emit; }
  assert.equal(events[0][1], 'MORPHOGENESIS_EPOCH_PREFLIGHT');
  const report = events[0][4];
  assert.equal(report.canFundEpoch, false);
  assert.equal(report.reason, 'no_profile_meets_minimum_tranche');
  assert.equal(report.orchestratorReserveTokens, plan.tokenPolicy.orchestratorReserveTokens);
  assert.equal(report.profiles.length, 1);
  conserved(plan.tokenPolicy);
  bindDispatchAssignments(plan, []);
  assert.equal(plan.tokenPolicy.rounds.epochPreflight.reason, 'no_dispatched_workers');
  conserved(plan.tokenPolicy);
}

function rejectUnfundedRebind() {
  const plan = planFor([bounded, formal], { tokens: 30000, workerShare: 0.5 });
  const assignment = plan.dispatchWorkers[0];
  const bound = bindDispatchAssignments(plan, [assignment, assignment]);
  assert.equal(bound.admissionBlocked, true);
  assert.equal(bound.binding.reason, 'worker_budget_below_role_minimum');
  assert.equal(plan.tokenPolicy.rounds.epochPreflight.canFundEpoch, false);
  assert.deepEqual(plan.dispatchWorkers, []);
  conserved(plan.tokenPolicy);
}

function exactShares() {
  const { tokenPolicy, dispatchWorkers } = planFor([bounded, bounded], {
    tokens: 22001, workerShare: 0.65, tokenPolicy: { minimumWorkerTokens: 1000 }
  });
  assert.equal(tokenPolicy.minimumWorkerTokens, 1000);
  for (let i = 0; i < 3; i++) {
    assert.equal(tokenPolicy.rounds.workerPool, 14300);
    assert.equal(tokenPolicy.orchestratorReserveTokens, 7701);
    conserved(tokenPolicy);
    applyWorkerBudget(tokenPolicy, dispatchWorkers);
  }
}

async function registered(db, kinds, options = {}) {
  const plan = planFor(kinds, options);
  const workers = plan.dispatchWorkers.map((entry, index) => {
    const tokens = plan.tokenPolicy.rounds.initial.workerTokens[index];
    return { ...entry, agentId: 'w' + index, executionBudget: { tokens },
      workerContract: { resources: { maxTokens: tokens, executionMode: tokens ? 'model' : 'deterministic' } } };
  });
  const mission = { missionId: 'm-' + kinds.join('-'), organizationId: 'o', projectId: 'p',
    morphogenesisPolicy: plan.tokenPolicy.epochPolicy };
  await registration.registerAutonomousRound({ agentId: parent, autonomyPlan: plan, db, normalizedMission: mission }, workers);
  return runtime.autonomousRounds.get(parent);
}

async function advance(state, scores) {
  const dispatched = [];
  state.results = new Map([...state.workerIds].map((agentId, i) => [agentId, {
    agentId, status: scores[i] == null ? 'failed' : 'completed', evidenceScore: scores[i], payload: {}
  }]));
  const step = createMorphogenesisEpochCoordinator({
    autonomousRounds: runtime.autonomousRounds, emit() {}, emitRoundEvaluated() {}, emitMorphogenesisContinuation() {},
    selectRoundSurvivors: (workers, policy) => ({ survivors: selectSurvivors(workers, policy.survivorCount) }),
    planAdaptiveContinuation: () => ({ adapted: false, reason: 'adaptation_not_required' }),
    queueContinuationMissions: contexts => contexts.map(ctx => {
      dispatched.push([ctx.survivor.agentId, ctx.continuation.workerTokens[ctx.index]]);
      return ctx.survivor.agentId;
    }),
    dispatchPendingContinuation() {}
  });
  await step(state, parent);
  return dispatched;
}

async function selection(db) {
  const first = await registered(db, [formal, bounded]);
  assert.deepEqual(await advance(first, [100, 40]), [['w1', 8000]]);
  assert.deepEqual(first.epochBudget.remainingByWorker, { w0: 0, w1: 4000 });
  assert.equal(first.epochBudget.remaining, 4000);
  const failed = await registered(db, [bounded, 'scout_cell']);
  assert.deepEqual(await advance(failed, [null, 100]), []);
  assert.equal(failed.plan.morphogenesisEpochStatus.reason, 'no_fundable_survivors');
  assert.equal(failed.epochBudget.remaining, 12000);
  const capped = await registered(db, [bounded, verifier]);
  assert.deepEqual(await advance(capped, [20, 90]), [['w0', 8000]]);
  assert.equal(capped.epochBudget.remaining, 4000);
  const split = await registered(db, [bounded, bounded, formal]);
  assert.deepEqual(await advance(split, [90, 40, 100]), [['w0', 8000], ['w1', 8000]]);
  assert.equal(split.epochBudget.remaining, 8000);
}

async function resume(db) {
  const state = await registered(db, [verifier, bounded], { minimumWorkerTokens: 4000,
    morphogenesisPolicy: { ...adaptive, targetWorkers: 1, maxEpochs: 2 } });
  assert.deepEqual(await advance(state, [90, 30]), [['w0', 4000]]);
  await recovery.persistRound(state, 'capacity-epoch-1', 'collecting');
  runtime.autonomousRounds.delete(parent);
  const restored = await recovery.restoreRound({ db, budgetRound: { ...state.checkpointScope,
    orchestratorId: parent, epoch: 1, stage: 'morphogenesis_epoch' } });
  assert.equal(restored.epochBudget.remainingByWorker.w0, 6000);
  assert.equal(restored.epochBudget.remaining, 12000);
  assert.deepEqual(await advance(restored, [100]), [['w0', 4000]]);
  assert.equal(restored.epochBudget.remainingByWorker.w0, 2000);
  assert.equal(restored.epochBudget.remaining, 8000);
  assert.deepEqual(await advance(restored, [100]), []);
  assert.equal(restored.plan.morphogenesisEpochStatus.reason, 'epoch_limit_reached');
}

function alternativeFunding() {
  const budget = { minimum: 8000, remainingByWorker: { w0: 9000 } };
  const input = { reservation: { budget }, state: { plan: { tokenPolicy: {} }, epochBudget: budget, workers: new Map() } };
  const funded = { survivors: [{ agentId: 'w0' }], workerTokens: [12000] };
  assert.equal(capacity.enforceLimits(input, { receipt: { resourceAllocationEffect: { status: 'applied' } } }, funded), false);
  assert.equal(capacity.enforceLimits(input, { decision: { challenge: { status: 'challenge_authorized' } } }, funded), false);
  funded.survivors = [{ agentId: 'slot', workerKind: formal }];
  assert.equal(capacity.enforceLimits(input, { cohortBlueprint: {} }, funded), false);
  funded.survivors = [{ agentId: 'slot', workerKind: 'scout_cell' }];
  assert.equal(capacity.enforceLimits(input, { cohortBlueprint: {} }, funded), true);
  assert.deepEqual(funded.workerTokens, [8000]);
}

async function exerciseBarrier(db) {
  const state = await registered(db, ['scout_cell', bounded]);
  state.plan.aTeam = { activated: true };
  state.results = new Map([...state.workerIds].map(agentId => [agentId, {
    agentId, status: 'completed', evidenceScore: agentId === 'w0' ? 100 : 70, payload: {}
  }]));
  state.advanced = true;
  state.roundPhase = 'barrier_ready';
  const durable = require('../src/services/durableContinuationService');
  const claim = durable.claimContinuation;
  const emit = runtime.emit;
  runtime.emit = () => {};
  const attempted = [];
  durable.claimContinuation = async item => { attempted.push(item.agentId); return false; };
  try {
    const rounds = require('../src/services/agentRoundService');
    assert.equal(await rounds.resumeMorphogenesisBarrier(state, parent), true);
    assert.deepEqual(attempted, ['w1']);
    const rows = await db.all('SELECT agent_id, mission_json FROM continuation_queue');
    assert.deepEqual(rows.map(row => row.agent_id), ['w1']);
    const mission = JSON.parse(rows[0].mission_json);
    assert.equal(mission.executionBudget.tokens, 8000);
    assert.equal(mission.workerContract.resources.maxTokens, 8000);
    assert.deepEqual(mission.budgetRound.epochBudgetSnapshot.remainingByWorker, { w0: 0, w1: 4000 });
    assert.equal(mission.budgetRound.epochBudgetSnapshot.remaining, 4000);
  } finally {
    durable.claimContinuation = claim;
    runtime.emit = emit;
    runtime.pendingContinuations.delete('w1');
  }
}

async function main() {
  compareProfiles();
  exactShares();
  conserved(planFor([bounded, formal], { tokens: 13006 }).tokenPolicy);
  refusals();
  rebindAndReport();
  rejectUnfundedRebind();
  alternativeFunding();
  const db = openDatabase();
  try {
    await db.exec(`CREATE TABLE agents (id TEXT, parent_agent_id TEXT, status TEXT, runtime_pid INTEGER);
      CREATE TABLE garage_queue (worker_id TEXT, status TEXT, phase TEXT);
      CREATE TABLE continuation_queue (id TEXT PRIMARY KEY, agent_id TEXT, orchestrator_id TEXT,
        mission_json TEXT, status TEXT, organization_id TEXT, project_id TEXT, updated_at TEXT);
      INSERT INTO agents VALUES ('w0','capacity-parent','completed',NULL),
      ('w1','capacity-parent','completed',NULL),('w2','capacity-parent','completed',NULL);`);
    await selection(db);
    await resume(db);
    await exerciseBarrier(db);
    console.log('Adaptive epoch preflight, eligibility, caps, refunds and checkpoint recovery PASS.');
  } finally { runtime.autonomousRounds.delete(parent); await db.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
