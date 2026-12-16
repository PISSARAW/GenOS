'use strict';

process.env.GENOS_DISABLE_DOTENV = '1';
const expectMissingImage = process.argv.includes('--expect-missing-image');
if (expectMissingImage) delete process.env.GENOS_TEST_SANDBOX_IMAGE;
process.env.GENOS_GVX_LEDGER_HMAC_SECRET = 'gqwf-trinity-qualification-test-only';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

process.env.NODE_ENV = 'test';
process.env.GENOS_DB_BACKUP_SKIP = '1';
process.env.GENOS_EPISTEMIC_RECEIPT_SECRET = crypto.randomBytes(32).toString('hex');

const database = require('../src/db');
const missionIdentity = require('../src/services/missionIdentityService');
const strategy = require('../src/services/strategyExecutionService');
const strategies = require('../src/services/strategyContractService');
const missions = require('../src/services/agentRuntimeAdapter/missionWorkers');
const evidenceBarrier = require('../src/services/workerEvidenceBarrier');
const comparativeBarrier = require('../src/services/trinityComparativeBarrier');
const telemetry = require('../src/services/telemetryObserver');
const { assertPublishers } = require('./helpers/trinityMissionPublisherProbe.cjs');

const workerAssignments = {
  basic_implementation: { workerKind: 'experimental_worker', methodContract: experimentMethod() },
  interview_plan_implementation: { specialtyNiche: 'planned_world', methodContract: nicheMethod() },
  self_correcting_implementation: { methodContract: adaptiveMethod() }
};

function problem() {
  return { version: 1, methodId: 'lpt', parameters: {
    jobs: [3, 3, 2, 2, 2].map((duration, index) => ({ id: `job-${index}`, duration })), machines: 2
  } };
}

function experimentMethod() {
  return { version: 1, methodId: 'measure_lpt', parameters: {
    ...problem().parameters, threshold: 7
  } };
}

function nicheMethod() {
  return { version: 1, methodId: 'niche_procedure', parameters: { niche: 'planned_world', procedure: problem() } };
}

function adaptiveMethod() {
  return { version: 1, methodId: 'adapt_procedure', parameters: { targetMakespan: 6, trials: [
    { strategy: 'controlled_probe', procedure: problem() },
    { strategy: 'bounded_search', procedure: problem() }
  ] } };
}

function verifyAdaptiveFixture() {
  const { assertAdaptiveInput } = require('../src/services/agents/workerScopedProcedures');
  assert.equal(assertAdaptiveInput(adaptiveMethod()), true);
  const unsupportedStrategy = adaptiveMethod();
  unsupportedStrategy.parameters.trials[1].strategy = 'causal_bisection';
  assert.throws(() => assertAdaptiveInput(unsupportedStrategy), { code: 'WORKER_ADAPTATION_INVALID' });
  const changedProblem = adaptiveMethod();
  changedProblem.parameters.trials[1].procedure.parameters.machines = 3;
  assert.throws(() => assertAdaptiveInput(changedProblem), { code: 'WORKER_ADAPTATION_INVALID' });
  const unsupportedProcedure = adaptiveMethod();
  unsupportedProcedure.parameters.trials[1].procedure.methodId = 'subset_sum';
  assert.throws(() => assertAdaptiveInput(unsupportedProcedure), { code: 'WORKER_ADAPTATION_INVALID' });
}

function claimPlans() {
  return [
    'supported_for_this_input',
    "Procedure executed within declared niche 'planned_world'.",
    '2 bounded strategy trials executed; best observed makespan 6.'
  ].map((claim) => ({ claim, commandIds: ['npm-test'] }));
}

async function createWorkspace(db, root) {
  const source = path.join(root, 'workspace');
  await fs.mkdir(source);
  const methods = { experimental: experimentMethod(), planned: nicheMethod(), adaptive: adaptiveMethod() };
  await fs.writeFile(path.join(source, 'methods.json'), JSON.stringify(methods));
  await fs.writeFile(path.join(source, 'package.json'), JSON.stringify({ private: true,
    scripts: { test: 'node test.js' } }));
  await fs.copyFile(path.join(__dirname, 'helpers/trinityScheduleCheck.cjs'), path.join(source, 'test.js'));
  await db.run("INSERT INTO organizations (id, name) VALUES ('gqwf-qual-org', 'GQWF qualification')");
  await db.run(`INSERT INTO projects (id, organization_id, name)
    VALUES ('gqwf-qual-project', 'gqwf-qual-org', 'GQWF qualification')`);
  await db.run(`INSERT INTO workspaces (id, name, path, organization_id, project_id)
    VALUES (?, ?, ?, 'gqwf-qual-org', 'gqwf-qual-project')`,
  'gqwf-qual-ws', 'GQWF qualification', source);
  await db.run(`INSERT INTO agents
    (id, name, role, status, agent_type, execution_mode, workspace_id, model_tier, language, isolation_mode,
     cognitive_budget, cognitive_baseline_budget, metadata_json)
    VALUES ('gqwf-qual-agent', 'GQWF qualification', 'orchestrator', 'idle', 'GenOS', 'orchestrator', ?,
      'Local', 'JavaScript', 'Branch', 100000, 100000, '{}')`, 'gqwf-qual-ws');
  const contract = strategies.buildStrategyContract({ mission: 'Execute a bounded comparative mission.', allowPrototype: true });
  contract.execution_pipeline = ['deterministic_execution'];
  contract.promotion.require_independent_verification = true;
  contract.promotion.require_epistemic_assurance = false;
  contract.promotion.native_verification = { executions: 2, latencyMs: 30000 };
  await strategies.saveContract(db, { agentId: 'gqwf-qual-agent', workspaceId: 'gqwf-qual-ws',
    contract, createdBy: 'gqwf-trinity-qualification' });
  return source;
}

function missionInput(source, missionId) {
  return { missionId, prompt: 'Run Trinity: solve the LPT scheduling fixture and verify the checked workspace.',
    workspaceRoot: source, autonomousOrchestration: true, executionBudget: {
      tokens: 12000, workerShare: 0.75, orchestratorReserve: 0.25, events: 180, latencyMs: 120000
    }, executionPolicy: { gqwfV2: true, requestedWorkers: 3, workerFanoutLimit: 3, allowFileEdits: true },
    workerAssignments, trinityVariantId: 'controlled', trinityIntegrationChecks: ['npm-test'],
    trinityClaimVerificationChecks: claimPlans(), executor: 'local', localRuntime: true, silentUpdates: true };
}

function autonomyPlan(input) {
  const service = require('../src/services/trinityService');
  const variants = require('../src/services/trinityVariantService');
  const kinds = require('../src/services/topologyWorkerKindService');
  const differentiation = require('../src/services/trinityDifferentiationService');
  const analysis = service.analyzeMission(input.prompt);
  const selection = variants.selectForMission(input.prompt, { variantId: input.trinityVariantId });
  const members = kinds.applyTopologyWorkerKinds('trinity', differentiation.differentiate(analysis.members, {
    goal: input.prompt, domain: analysis.domain, design: selection.experimentalDesign
  }), input.workerAssignments);
  const design = service.designHypotheses(input.prompt, {
    integrationChecks: input.trinityIntegrationChecks,
    claimVerificationChecks: input.trinityClaimVerificationChecks
  });
  design.variantSelection = selection;
  return { trinity: { ...analysis, activated: true, missionId: null, experimentId: null,
    variantSelection: selection, members, hypothesisDesign: design, threshold: 0.70 },
    tokenPolicy: { total: 12000, workerShare: 0.75, orchestratorReserve: 0.25, allocation: 'fixed' },
    workers: members, dispatchWorkers: members };
}

async function runMission(db, source, missionId) {
  const input = missionInput(source, missionId);
  const row = await db.get('SELECT * FROM agents WHERE id = ?', 'gqwf-qual-agent');
  const contractRecord = await strategies.getLatestContract(db, 'gqwf-qual-agent', 'gqwf-qual-ws');
  await missionIdentity.create(db, { missionId, objective: input.prompt, orchestratorAgentId: row.id });
  const run = await strategy.createExecutionRun(db, { agentId: row.id, missionId,
    budget: input.executionBudget, contractRecord });
  const ctx = { db, agentId: row.id, dispatchedAgent: row, normalizedMission: input,
    autonomyPlan: autonomyPlan(input), contractRecord, executionRun: run, workspaceRoot: source,
    silentUpdates: true };
  const workers = await missions.orchestrateAutonomousWorkers(ctx);
  assert.equal(workers.length, 3, 'the mission dispatcher must create all three Trinity workers');
  for (const worker of workers) fsSync.realpathSync(worker.workspaceRoot);
  await evidenceBarrier.runEvidenceBarrier({ db, agentId: row.id, normalizedMission: input,
    autonomyPlan: ctx.autonomyPlan, contractRecord, autonomousWorkers: workers, strict: true });
  await assertPublishers(db, { ctx, workers });
  await assertTruthScope(db, { ctx, workers });
  assert.equal(ctx.autonomyPlan.missionClosure?.success, true,
    JSON.stringify(ctx.autonomyPlan.missionClosure || null));
  assert.equal(ctx.autonomyPlan.missionClosure?.closureChecks?.independentOracle, true);
  assert.equal(ctx.autonomyPlan.missionClosure.missionId, ctx.autonomyPlan.trinity.missionId,
    'the comparison closure must retain the mission identity sealed into its worker proofs');
  return { ctx, workers, experimentId: ctx.autonomyPlan.trinity.missionId };
}

async function assertTruthScope(db, input) {
  const { ctx, workers } = input;
  const compiled = ctx.autonomyPlan.missionTruthGraph;
  for (const worker of workers) {
    const run = await db.get('SELECT id FROM strategy_execution_runs WHERE agent_id=? ORDER BY rowid DESC LIMIT 1', worker.agentId);
    const claim = compiled.claims.find(value => value.id === `receipt_claim_${run.id}`);
    assert.equal(claim?.confidence, 'supported', 'the closed comparison must compile its actual child receipts');
    assert.deepEqual(claim.sources, [`receipt_${run.id}`]);
  }
  const root = await require('../src/services/reportCompilerService').buildTruthGraph(db, ctx.agentId,
    { missionId: ctx.normalizedMission.missionId });
  assert.notEqual(root.status, 'unavailable');
  assert.equal(root.nodes.filter(node => node.kind === 'execution_receipt').length, 0,
    'the child receipts must not be relabeled as evidence of the root mission');
}

async function assertEscalatedComparison(db, result) {
  await telemetry.flush(10000);
  const worlds = await db.all(`SELECT world_number, agent_id, status, evidence_vector_json FROM trinity_worlds
    WHERE experiment_id = ? ORDER BY world_number`, result.experimentId);
  assert.equal(worlds.length, 3);
  assert.deepEqual(worlds.map((world) => world.world_number), [1, 2, 3]);
  assert.equal(new Set(worlds.map((world) => world.agent_id)).size, 3);
  const reports = await comparativeBarrier.buildWorldReportsFromMission(db, result.experimentId);
  assert.equal(reports.length, 3);
  await assertMissionProofBoundary(db, { workerId: worlds[0].agent_id,
    childMissionId: result.experimentId, rootMissionId: result.ctx.normalizedMission.missionId });
  assert.ok(reports.every((entry) => entry.report?.outcome === 'success'));
  assert.ok(worlds.every((world) => world.status === 'compared'));
  assert.ok(worlds.every((world) => {
    const vector = JSON.parse(world.evidence_vector_json || '{}');
    const replayedProcedure = world.world_number === 1
      ? vector.correctness === null && vector.robustness === null
      : vector.correctness === 1 && vector.robustness === 0.5;
    return replayedProcedure && vector.coverage === null;
  }), `production comparison must not fabricate unmeasured vector dimensions: ${JSON.stringify(worlds)}`);
  assert.ok(reports.every((entry) => !Object.hasOwn(entry.report.evidenceVectorEvidence || {}, 'coverage')),
    'finite procedure checks must not claim universal coverage without a dedicated proof');
  for (const world of worlds) {
    const events = await db.all(`SELECT event_type FROM telemetry_events WHERE agent_id = ?
      AND event_type IN ('DETERMINISTIC_WORKER_STARTED', 'EVIDENCE_REPORT', 'AGENT_COMPLETED')`, world.agent_id);
    assert.deepEqual(events.map((event) => event.event_type).sort(), [
      'DETERMINISTIC_WORKER_STARTED', 'EVIDENCE_REPORT', 'AGENT_COMPLETED'
    ].sort());
  }
  const comparison = result.ctx.autonomyPlan.trinity.comparison;
  assert.equal(comparison.canMerge, false, JSON.stringify(comparison));
  assert.equal(comparison.outcome, 'ESCALATE_EXPERIMENT');
  assert.equal(comparison.reason, 'required_evidence_vector_or_provenance_missing');
  assertExamination(comparison.crossExamination);
  assert.ok(Number.isFinite(comparison.bestScore));
  assert.equal(comparison.promotion.promoted, false);
  const experiment = await db.get('SELECT status, decision_json FROM trinity_experiments WHERE mission_id = ?', result.experimentId);
  assert.equal(experiment.status, 'escalated');
  assert.equal(JSON.parse(experiment.decision_json).outcome, 'ESCALATE_EXPERIMENT');
}

function assertExamination(examination) {
  assert.equal(examination.worlds.length, 3);
  if (expectMissingImage) {
    assert.equal(examination.status, 'partial');
    for (const world of examination.worlds) {
      assert.equal(world.status, 'unresolved');
      assert.equal(world.reason, 'TEST_SANDBOX_UNAVAILABLE');
      assert.deepEqual(world.receipts, []);
    }
    return;
  }
  const reasons = examination.worlds.map(world => world.reason || world.status);
  assert.equal(examination.status, 'complete', 'Independent verification: ' + reasons.join(', '));
  assert.ok(examination.worlds.every(world => world.status === 'verified' && world.receipts.length === 1));
}

async function assertMissionProofBoundary(db, input) {
  const run = await db.get('SELECT id FROM strategy_execution_runs WHERE agent_id=? ORDER BY rowid DESC LIMIT 1', input.workerId);
  const observations = await require('../src/services/biologicalWorkerStore').observations(db, run.id);
  const terminal = observations.find(item => item.event.eventType === 'AGENT_COMPLETED').event;
  const event = { executionRunId: run.id, nativeOracleRef: terminal.payload.nativeOracleRef,
    evidenceReport: terminal.payload.evidenceReport };
  const checks = require('../src/services/missionDossierOracleVerification');
  assert.equal(await checks.trustedEvent({ db, workerId: input.workerId, event, missionId: input.childMissionId }), true);
  assert.equal(await checks.trustedEvent({ db, workerId: input.workerId, event, missionId: input.rootMissionId }), false,
    'a valid child proof cannot be relabeled as a root mission proof');
}

async function qualify(root) {
  const dbPath = path.join(root, 'qualification.sqlite');
  const previousCapsuleRoot = process.env.GENOS_CAPSULE_ROOT;
  const previousSnapshotRoot = process.env.GENOS_SNAPSHOT_ROOT;
  const capsuleRoot = path.join(root, 'capsules', `gqwf-trinity-${crypto.randomUUID()}`);
  const snapshotRoot = path.join(os.tmpdir(), `gqwf-snap-${crypto.randomUUID().slice(0, 8)}`);
  await fs.mkdir(capsuleRoot, { recursive: true });
  process.env.GENOS_CAPSULE_ROOT = capsuleRoot;
  process.env.GENOS_SNAPSHOT_ROOT = snapshotRoot;
  let db = await database.getDatabase(dbPath);
  const workers = [];
  try {
    const source = await createWorkspace(db, root);
    const mission = await runMission(db, source, 'mission-three-worker-promotion');
    workers.push(...mission.workers);
    await require('../src/services/garageRuntimeService').stop(db);
    await assertEscalatedComparison(db, mission);
    await telemetry.flush(10000);
    await database.closeDatabase();
    db = await database.getDatabase(dbPath);
    const replay = await db.get('SELECT status, decision_json FROM trinity_experiments WHERE mission_id = ?', mission.experimentId);
    assert.equal(replay.status, 'escalated');
    const decision = JSON.parse(replay.decision_json);
    assert.equal(decision.outcome, 'ESCALATE_EXPERIMENT');
    assertExamination(decision.crossExamination);
    await assertPublishers(db, mission);
  } finally {
    await telemetry.flush(10000);
    await require('../src/services/garageRuntimeService').stop(db);
    await database.closeDatabase();
    for (const worker of workers) await require('../src/services/agentWorkspaceLifecycleService')
      .cleanupWorkspace(worker.workspaceRoot).catch(() => {});
    if (path.basename(capsuleRoot).startsWith('gqwf-trinity-')
        && path.basename(path.dirname(capsuleRoot)) === 'capsules') {
      await fs.rm(capsuleRoot, { recursive: true, force: true });
    }
    await fs.rm(snapshotRoot, { recursive: true, force: true });
    if (previousCapsuleRoot === undefined) delete process.env.GENOS_CAPSULE_ROOT;
    else process.env.GENOS_CAPSULE_ROOT = previousCapsuleRoot;
    if (previousSnapshotRoot === undefined) delete process.env.GENOS_SNAPSHOT_ROOT;
    else process.env.GENOS_SNAPSHOT_ROOT = previousSnapshotRoot;
  }
}

async function main() {
  verifyAdaptiveFixture();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gqwf-trinity-qualification-'));
  try { await qualify(root); }
  finally { await fs.rm(root, { recursive: true, force: true }); }
  if (expectMissingImage) console.log('Trinity missing sandbox, zero verified claims, escalation and restart: PASS');
  else console.log('GQWF Trinity three-worker run, native SYNAPSE parent lineage, independent claim checks, fail-closed comparison and restart: PASS');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
