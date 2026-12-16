'use strict';

const assert = require('node:assert/strict');
const { produce, limit, output } = require('./model.cjs');
const base = require('../../../backend/tests/helpers/missionProtocolsMorphFixture');
const fixture = require('../../../backend/tests/helpers/ateamLiveMorphogenesisFixture.cjs');
const services = '../../../backend/src/services/';
const teams = require(services + 'aTeam/aTeamRuntime');
const receipts = require(services + 'aTeam/adaptation/liveMorphogenesisReceipt');
const { executeTeamRun } = require(services + 'aTeam/execution/teamExecutionService');
const { compileQualityContract } = require(services + 'qualityElevation/qualityElevationService');
const { verifyRegimeCandidate } = require('../holdout-oracles/regime-change-oracles.cjs');
const data = require('../regime-change-task-set.json');

function mission(ctx, id) {
  return fixture.mission(ctx, { id, role: 'bounded_worker', kind: 'bounded_worker',
    quality: ctx.quality, lease: ctx.lease });
}

async function add(ctx, id, name) {
  const worker = mission(ctx, id);
  const { db } = ctx;
  const { role, workerKind, workerContract, workerAssignment } = worker;
  await db.run(`INSERT INTO agents(id,name,role,status,execution_mode,parent_agent_id,workspace_id,metadata_json)
    VALUES(?,?,?,'idle','worker',?,'morph-ws',?)`, id, role, role, ctx.agentId,
    JSON.stringify({ workerKind, workerContract }));
  await require(services + 'missionIdentityService').attachAgent(db, { missionId: ctx.missionId, agentId: id, role });
  return { memberId: name, workerId: id, agentId: id, domain: name, subSystem: name, role, workerKind,
    workerAssignment, dependsOn: name === 'final' ? ['author'] : [], mission: worker.prompt,
    executionBudgetTokens: worker.executionBudget.tokens, status: 'ACTIVE', capabilities: ['constraints'] };
}

async function form(ctx, run) {
  const { db } = ctx;
  ctx.fixtureBudget = 10000;
  ctx.qualityRuntime = { finalArtifactMemberId: 'final' };
  ctx.task = run.task.prompt;
  ctx.lease = await require(services + 'missionIdentityService').attachOrchestrator(db,
    { missionId: ctx.missionId, agentId: ctx.agentId });
  ctx.quality = compileQualityContract({ domain: 'generic', policy: 'fast', requireCalibration: false,
    maxIterations: 1, budgetMaxTokens: limit, maxOutputTokens: output,
    mission: 'Soumettre un dossier JSON structuré pour le problème. Contrôle interne de forme et lisibilité uniquement. Exactitude évaluée indépendamment.' });
  ctx.contractRecord = await require(services + 'strategyContractService').saveContract(db,
    { agentId: ctx.agentId, problem: ctx.task });
  const members = [await add(ctx, 'draft-worker', 'author'), await add(ctx, 'final-worker', 'final')];
  const adaptiveMorphogenesis = { version: 2, mode: 'automatic', requireTransition: false, budgetPressureRatio: 0.1 };
  const formed = await teams.createRun({ db, missionId: ctx.agentId, idempotencyKey: 'real-pair',
    goal: ctx.task, qualityElevation: ctx.quality, requiredCapabilities: [{ capability: 'constraints', weight: 1 }],
    qualityRuntime: ctx.qualityRuntime, status: 'RUNNING', phase: 'EXECUTION',
    ...(run.arm === 'adaptive' ? { adaptiveMorphogenesis } : {}),
    execution: { organizationPolicy: { variant: 'pipeline' }, runtimeMissionId: ctx.missionId }, members });
  const claimed = await teams.claimExecution({ db, teamRunId: formed.run.teamRunId, ownerId: ctx.agentId });
  ctx.runnerToken = claimed.token;
  ctx.run = await require(services + 'aTeam/adaptation/liveMorphogenesisPreparation').prepare({
    db, run: claimed.run, parent: { workspace_id: 'morph-ws' } });
}

async function evaluateHandoff(ctx, member, run) {
  const handoffs = member.handoffContext;
  if (member.memberId === 'author') {
    assert.equal(handoffs.length, 0);
    return [];
  }
  assert.equal(handoffs.length, 1);
  const h = handoffs[0];
  assert.equal(h.producer.agentId, 'draft-worker');
  const dossier = await require(services + 'aTeamHandoffEvidenceService').telemetryDossier(ctx.db, h.producer.agentId);
  assert.ok(JSON.stringify(dossier).includes(JSON.stringify(run.draft).slice(1, -1)));
  assert.ok(run.gates[0].passed && run.draft && h.digest && h.handoffId);
  run.handoff = { id: h.handoffId, digest: h.digest };
  return [{ handoffId: h.handoffId, digest: h.digest, version: h.version,
    passed: true, evidenceRefs: ['mission', 'ollama://' + run.model] }];
}

async function launch(ctx, member, run) {
  const { db } = ctx;
  const worker = mission(ctx, member.workerId);
  worker.prompt = member.mission;
  const executionRun = await fixture.startWorker(ctx, worker);
  const executionRunId = executionRun.id;
  await db.run("UPDATE agents SET status='running' WHERE id=?", member.workerId);
  const handoffs = await evaluateHandoff(ctx, member, run);
  const { report, result } = await produce(run, member, ctx.quality);
  if (handoffs.length) report.handoffEvaluations = handoffs;
  report.qualityElevationReceipt = await require(services + 'qualityElevation/qualityReceiptService')
    .issueQualityReceipt({ db, worker, result, executionRunId, artifact: report.workerArtifact, report });
  const tokens = result.session.budget.tokens;
  const saved = await require(services + 'strategyExecutionService').recordExecutionEvent(db, worker.agentId, {
    eventType: 'AGENT_COMPLETED', timestamp: new Date().toISOString(), action: 'COMPLETE',
    detail: 'Local metered Ollama generation, typed JSON validation. Exact solution correctness scored separately.',
    payload: { executionRunId, evidenceReport: report, usage: { tokens, billableTokens: tokens } } });
  assert.equal(saved?.run?.status, 'completed');
  await require(services + 'missionEnvelopeAuthority').assertCompletedRunEvidence(db,
    { agentId: worker.agentId, runId: executionRunId });
  await db.run("UPDATE agents SET status='completed',runtime_pid=NULL WHERE id=?", worker.agentId);
  await db.run(`INSERT INTO telemetry_events(agent_id,event_type,action,detail,payload_json)
    VALUES(?,?,?,?,?)`, worker.agentId, 'EVIDENCE_REPORT', 'VALIDATE_EVIDENCE',
    'Local Ollama output validated against JSON structure', JSON.stringify({ executionRunId, evidenceReport: report }));
  run.workers.push({ worker: worker.agentId, id: executionRunId, tokens, receipt: report.qualityElevationReceipt.receiptId });
}

function grade(task, text) {
  let candidate;
  try { candidate = JSON.parse(text); }
  catch { return { passed: false, reason: 'invalid-candidate' }; }
  return verifyRegimeCandidate(task, candidate);
}

async function check(ctx, run) {
  const stored = await require(services + 'aTeam/teamRunStore').load(ctx.db, ctx.run.teamRunId);
  const live = stored.execution.liveMorphogenesis;
  run.status = live?.status || 'disabled';
  const verified = await receipts.forClosure(ctx.db, stored);
  if (run.arm === 'control') assert.equal(run.status, 'disabled');
  if (run.status !== 'COMMITTED') return;
  assert.ok(verified.passed);
  run.proof = live.receipt;
  const binding = run.proof.plan.aTeamPendingReplacement;
  assert.equal(binding.source.receiptId, run.workers[0].receipt);
  assert.notEqual(binding.candidateWorkerId, 'final-worker');
  // A committed replacement may still fail its own quality gate.
  if (!run.workers[1] && run.error) return;
  assert.equal(binding.candidateWorkerId, run.workers[1].worker);
  run.transition = true;
}

async function execute(ctx, run) {
  await form(ctx, run);
  const closure = await executeTeamRun({ db: ctx.db, teamRunId: ctx.run.teamRunId, runnerToken: ctx.runnerToken,
    plan: { members: ctx.run.members }, launch: member => launch(ctx, member, run),
    onBlocked: async (member, reason) => { throw Error(JSON.stringify(reason)); },
    options: { timeoutMs: 180000, pollMs: 25 } });
  run.closure = closure.status;
  run.gate = closure.finalQuality.passed;
  run.rejected = closure.completionInput.invariants.filter(x => !x.passed).map(x => x.id);
  return closure.accepted;
}

async function trial(spec) {
  const ctx = await base.create();
  const run = { ...spec, task: data.tasks.find(t => t.id === spec.id), workers: [], calls: [], gates: [],
    success: false, transition: false, started: new Date().toISOString() };
  const start = performance.now();
  try {
    let accepted;
    try { accepted = await execute(ctx, run); }
    catch (error) { run.error = error.stack; }
    run.elapsedMs = Math.round(performance.now() - start);
    if (ctx.run) await check(ctx, run);
    if (run.final) run.grade = grade(run.task, run.final);
    if (run.draft) run.draftGrade = grade(run.task, run.draft);
    run.success = Boolean(accepted && run.gate && run.grade?.passed && run.workers.length === 2);
    run.tokens = run.calls.reduce((sum, call) => sum + call.usage.inputTokens + call.usage.outputTokens, 0);
    return run;
  } finally { await ctx.close(); }
}

module.exports = { trial, data };
