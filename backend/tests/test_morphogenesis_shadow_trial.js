'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { openDatabase } = require('./helpers/biologyDatabase');
const { shaFile } = require('../src/services/morphogenesis/synthesis/processCampaignAdapter');
const { createEpochBudget } = require('../src/services/morphogenesis/morphogenesisEpochBudget');
const { createMorphogenesisEpochCoordinator } = require('../src/services/morphogenesis/morphogenesisEpochCoordinator');
const { planAdaptiveContinuation } = require('../src/services/agentRoundService');
const { registerShadowTrial } = require('../src/services/morphogenesis/morphogenesisShadowTrial');
const { proposeShadowTrial } = require('../src/services/morphogenesis/organizationHypothesisExperiment');
const store = require('../src/services/morphogenesis/morphogenesisVerifiedOutcomeStore');
const calibration = require('../src/services/morphogenesis/morphogenesisSelectorCalibration');
const capabilities = require('../src/services/topologyCapabilityService').MODE_CAPABILITIES.trinity;

const secret = randomUUID();
process.env.GENOS_EPISTEMIC_RECEIPT_SECRET = secret;
const tenant = { organizationId: 'org', projectId: 'p' };
const kinds = ['bounded_worker', 'specialist', 'adaptive_worker'];
const commandSha256 = shaFile(process.execPath);

function adapter(name) {
  const artifactPath = path.resolve(__dirname, 'helpers', name);
  return { driver: 'process-v1', command: process.execPath, args: [], commandSha256,
    framework: 'shadow-test', artifactPath, artifactSha256: shaFile(artifactPath),
    provenance: 'local-runtime', evidenceScope: 'native-runtime', adapterVersion: '1' };
}

function config(taskId) {
  const verifier = adapter('shadowTrialVerifier.cjs');
  verifier.environment = { GENOS_EPISTEMIC_RECEIPT_SECRET: secret };
  return { runtime: adapter('shadowTrialArm.cjs'), verifier,
    task: { taskId, taskFamily: 'finite', modelId: 'deterministic-test', seed: 1,
      toolPolicyHash: 'no-tools', split: 'train' },
    limits: { candidateId: 'variant:trinity:pareto', maxTokens: 9000, minimumArmTokens: 1000,
      verifierTokens: 900, latencyBudgetMs: 15000 } };
}

function stateFor(db, missionId) {
  const scope = { ...tenant, missionId };
  const members = kinds.map((workerKind, index) => ({ agentId: 'w' + index, workerKind }));
  return { db, ...tenant, checkpointScope: scope, epoch: 0, epochBudget: createEpochBudget(12000, {}, 8000),
    normalizedMission: { ...scope, prompt: 'Comparer qualité, coût et latence entre plusieurs objectifs.',
      topologyCapabilityInventory: { available: capabilities }, missionCapabilityPlan: { availableCapabilities: capabilities },
      morphogenesisPolicy: { adaptive: true } },
    plan: { selectedTopology: 'trinity', tokenPolicy: { rounds: { continuation: { pool: 12000, survivorCount: 3 } } } },
    workers: new Map(members.map(w => [w.agentId, w])), workerIds: new Set(members.map(w => w.agentId)),
    results: new Map(members.map(w => [w.agentId, { ...w, evidenceScore: 10, status: 'completed', payload: {} }])) };
}

async function advance(state) {
  const events = [];
  const step = createMorphogenesisEpochCoordinator({ autonomousRounds: new Map(),
    selectRoundSurvivors: survivors => ({ survivors }), planAdaptiveContinuation,
    emitRoundEvaluated() {}, emitMorphogenesisContinuation() {},
    emit: (id, name, category) => events.push({ id, name, category }),
    queueContinuationMissions: () => assert.fail('No production dispatch during a shadow trial') });
  await step(state, 'parent');
  const status = state.plan.morphogenesisEpochStatus;
  assert.equal(status.reason, 'selector_no_change', JSON.stringify(status));
  assert.equal(events[0].name, 'MORPHOGENESIS_EPOCHS_STOPPED');
  assert.equal(state.plan.morphogenesisEpochDecision.policy.decision.interventionScale, 'NO_CHANGE');
  assert.equal(state.epoch, 0);
  return status.shadowTrial;
}

async function testProposal(db) {
  const state = stateFor(db, 'passive');
  state.normalizedMission.morphogenesisPolicy.shadowTrial = config('untrusted');
  assert.equal(await advance(state), undefined);
  assert.equal(state.epochBudget.remaining, 12000);
  const policy = state.plan.morphogenesisEpochDecision.policy;
  const { limits } = config('task');
  const plan = proposeShadowTrial(policy, limits);
  assert.equal(plan.decision, 'MEASURE');
  assert.equal(plan.executionAuthorized, false);
  assert.equal(plan.candidate.candidateId, limits.candidateId);
  assert.deepEqual(plan.arms.map(arm => arm.budgetTokens), [4050, 4050]);
  assert.equal(proposeShadowTrial(policy, { ...limits, maxTokens: 1001 }), null);
  assert.equal(proposeShadowTrial(policy, { ...limits, candidateId: 'unknown' }), null);
  const item = policy.portfolio.ranking.candidates.find(entry => entry.id === limits.candidateId);
  item.eligible = false;
  assert.equal(proposeShadowTrial(policy, limits), null);
  item.eligible = true;
  policy.portfolio.calibration.scales.COHORT_REPLACEMENT.candidates[item.id] = { status: 'calibrated' };
  assert.equal(proposeShadowTrial(policy, limits), null);
}

async function run(db, taskId, contract = config(taskId)) {
  const state = stateFor(db, taskId);
  const release = registerShadowTrial(db, state.checkpointScope, contract);
  try {
    const result = await advance(state);
    const experiment = state.plan.morphogenesisEpochDecision.shadowExperiment;
    assert.equal(experiment.decision, 'MEASURE');
    assert.equal(experiment.executionAuthorized, false);
    assert.equal(result.promoted, false);
    assert.equal(result.chargedTokens, 9000);
    assert.equal(state.epochBudget.remaining, 3000);
    return result;
  } finally { release(); }
}

async function campaign(db) {
  for (let index = 0; index < 40; index++) {
    const taskId = 'case-' + index;
    const contract = config(taskId);
    const split = index < 30 ? 'train' : 'validation';
    Object.assign(contract.task, { seed: index, split, modelId: 'fixture-' + split, taskFamily: 'tasks-' + split });
    const result = await run(db, taskId, contract);
    assert.equal(result.status, 'recorded', JSON.stringify(result));
  }
  const rows = await store.loadVerifiedOutcomes(db, { ...tenant, missionId: 'next' });
  const fit = calibration.compileCalibration(rows);
  assert.equal(fit.verifiedSampleCount, 40);
  const candidateId = 'variant:trinity:pareto';
  const selection = calibration.selectScale(fit, [{ candidateId, scale: 'COHORT_REPLACEMENT' }]);
  assert.equal(selection.candidateId, candidateId);
  const state = stateFor(db, 'fresh-mission');
  state.normalizedMission.morphogenesisPolicy.adaptive = false;
  const result = await planAdaptiveContinuation({ state, orchestratorId: 'parent',
    survivors: [...state.results.values()], continuation: { pool: 12000 } });
  assert.equal(result.adapted, false);
  assert.equal(result.decision.policy.portfolio.ranking.decision.decision, 'PROPOSE');
  assert.equal(result.decision.policy.decision.recipe.candidateId, candidateId);
  console.log('40 synthetic pairs in memory. Calibrated scale selection:', selection);
}

async function testLearning(db) {
  const positive = await run(db, 'positive');
  assert.equal(positive.status, 'recorded', JSON.stringify(positive));
  const negative = await run(db, 'negative');
  assert.equal(negative.status, 'recorded', JSON.stringify(negative));
  const scope = { ...tenant, missionId: 'next' };
  const rows = await store.loadVerifiedOutcomes(db, scope);
  assert.deepEqual(rows.map(row => row.actualGain), [-1, 1]);
  assert.ok(rows.every(calibration.verifiedRow));
  assert.equal(rows[1].id, positive.outcomeId);
  assert.equal((await store.loadVerifiedOutcomes(db, { ...scope, projectId: 'other' })).length, 0);
  const next = stateFor(db, 'next');
  await advance(next);
  const policy = next.plan.morphogenesisEpochDecision.policy;
  assert.equal(policy.portfolio.calibration.verifiedSampleCount, 2);
  assert.equal(policy.portfolio.calibration.status, 'unavailable');
  const replay = stateFor(db, 'positive');
  const release = registerShadowTrial(db, replay.checkpointScope, config('positive'));
  try {
    const observed = await advance(replay);
    assert.equal(observed.status, 'already_claimed');
    assert.equal(observed.outcomeId, positive.outcomeId);
    assert.equal(replay.epochBudget.remaining, 3000);
  }
  finally { release(); }
}

async function testConcurrentClaim(db) {
  const states = [stateFor(db, 'racing'), stateFor(db, 'racing')];
  const release = registerShadowTrial(db, states[0].checkpointScope, config('racing'));
  try {
    const results = await Promise.all(states.map(advance));
    assert.deepEqual(results.map(item => item.status).sort(), ['already_claimed', 'recorded']);
    assert.equal(results[0].trialId, results[1].trialId);
    assert.ok(states.every(state => state.epochBudget.remaining === 3000));
  } finally { release(); }
}

async function testAtomicity(db) {
  const before = await store.loadVerifiedOutcomes(db, { ...tenant, missionId: 'before' });
  await db.exec(`CREATE TRIGGER reject_trial BEFORE UPDATE ON morphogenesis_shadow_trials
    WHEN NEW.status='recorded' BEGIN SELECT RAISE(ABORT, 'test journal failure'); END`);
  const result = await run(db, 'interrupted');
  assert.equal(result.status, 'unverified');
  assert.deepEqual(await store.loadVerifiedOutcomes(db, { ...tenant, missionId: 'after' }), before);
  await db.exec('DROP TRIGGER reject_trial');
}

async function testHostBinding(db) {
  const host = require('../src/services/morphogenesis/shadowTrialHost');
  const { registerAutonomousRound } = require('../src/services/agentRuntimeAdapter/missionWorkersEpochRegistration');
  const { autonomousRounds } = require('../src/services/agentOrchestrationState');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shadow-test-'));
  const file = path.join(dir, 'operator.json');
  const scope = { ...tenant, missionId: 'bound' };
  const contract = config('bound');
  delete contract.verifier.environment;
  try {
    fs.writeFileSync(file, JSON.stringify({ schema: 'genos.morphogenesis.shadow-host/v1', scope, config: contract }));
    assert.throws(() => host.authorizeManifest(file, 'sha256:' + '0'.repeat(64)), /digest mismatch/);
    process.env.GENOS_SHADOW_MANIFEST = file;
    process.env.GENOS_SHADOW_MANIFEST_SHA256 = shaFile(file);
    require('../bin/genos-shadow-host.cjs');
    assert.equal(process.env.GENOS_SHADOW_MANIFEST, undefined);
    await db.exec(`CREATE TABLE workspaces(id TEXT, organization_id TEXT, project_id TEXT);
      ALTER TABLE agents ADD COLUMN workspace_id TEXT;
      INSERT INTO workspaces VALUES('ws','org','p');
      INSERT INTO agents(id,workspace_id) VALUES('parent','ws')`);
    const ctx = { db, agentId: 'parent', normalizedMission: { missionId: 'bound', projectId: 'elsewhere' } };
    await assert.rejects(() => host.bindRound(ctx), /tenant mismatch/);
    delete ctx.normalizedMission.projectId;
    const state = stateFor(db, scope.missionId);
    await registerAutonomousRound({ ...ctx, autonomyPlan: state.plan }, [...state.workers.values()]);
    assert.deepEqual(autonomousRounds.get('parent').checkpointScope, scope);
    assert.throws(() => registerShadowTrial(db, scope, contract), /already registered/);
  } finally {
    autonomousRounds.delete('parent');
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function testRefusals(db) {
  const bad = config('bad');
  bad.verifier = bad.runtime;
  assert.throws(() => registerShadowTrial(db, { ...tenant, missionId: 'bad' }, bad), /Independent/);
  const scope = { ...tenant, missionId: 'wrong-scope' };
  const release = registerShadowTrial(db, { ...scope, projectId: 'elsewhere' }, config('wrong-scope'));
  try { assert.equal(await advance(stateFor(db, scope.missionId)), undefined); }
  finally { release(); }
  for (const id of ['wrong-prediction', 'corrupt', 'overrun', 'wrong-certificate']) {
    assert.equal((await run(db, id)).status, 'unverified');
  }
  assert.equal((await store.loadVerifiedOutcomes(db, scope)).length, 2);
}

async function main() {
  const db = openDatabase();
  try {
    await db.exec(`CREATE TABLE agents (id TEXT, parent_agent_id TEXT, status TEXT, runtime_pid INTEGER);
      CREATE TABLE garage_queue (worker_id TEXT, status TEXT, phase TEXT);
      INSERT INTO agents VALUES ('w0','parent','completed',NULL),('w1','parent','completed',NULL),
      ('w2','parent','completed',NULL);`);
    if (process.argv.includes('--campaign')) return await campaign(db);
    await testProposal(db);
    await testLearning(db);
    await testRefusals(db);
    await testAtomicity(db);
    await testConcurrentClaim(db);
    await testHostBinding(db);
    console.log('Shadow trial: isolated deterministic processes, signed pairs, feedback and refusals PASS.');
  } finally { await db.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
