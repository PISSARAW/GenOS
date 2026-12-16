/**
 * Strategy execution facade (point #8 — promotion différée).
 *
 * Thin delegation layer: the event engine lives in strategyExecutionEvents,
 * the deferred-promotion gate (approval proof, promotion gate evaluation,
 * capsule confinement) lives in strategyPromotionGate. approveRun refuses
 * any promotion without a human-approval proof and a passing promotion gate.
 */

const crypto = require('crypto');
const { withTransaction } = require('../db');
const biologicalWorkers = require('./biologicalWorkerReceiptService');
const strategyContracts = require('./strategyContractService');
const events = require('./strategyExecutionEvents');
const progress = require('./strategyExecutionProgress');
const promotionGate = require('./strategyPromotionGate');
const selfModel = require('./selfModelService');
const survivalState = require('./survivalStateService');
const { evaluateReportWithAeis } = require('./epistemic/aeisPromotionBridge');
const { listVerifierDigests } = require('./verifierTrustRegistry');
const immuneMemoryRepository = require('./epistemic/immuneMemoryRepository');

function normalizedBudget(input) {
  const source = input || {};
  const budget = Object.fromEntries(Object.entries(events.DEFAULT_BUDGET).map(([key, fallback]) => {
    const value = Number(source[key]);
    const zeroTokenBudget = key === 'tokens' && source.deterministic === true && value === 0;
    return [key, zeroTokenBudget ? 0 : Number.isFinite(value) && value > 0 ? value : fallback];
  }));
  if (Object.hasOwn(source, 'deterministic')) budget.deterministic = source.deterministic === true;
  if (require('./experimentalBudgetContract').enabled(source)) {
    require('./experimentalBudgetContract').validateExecutionBudget(source);
    Object.assign(budget, { accountingMode: source.accountingMode, costUsd: null });
  }
  return budget;
}

function compileExecutionPlan(contract, budgetInput) {
  const budget = normalizedBudget(budgetInput);
  const verification = require('./epistemic/nativeOracleBudget').compile(contract, budgetInput?.verification, budget);
  if (verification) budget.verification = verification;
  const pipeline = contract.execution_pipeline || [];
  const strategyIds = (contract.strategy_portfolio || []).map((item) => item.id);
  return {
    budget,
    steps: pipeline.map((stageKey, sequence) => ({
      sequence,
      stageKey,
      strategyIds,
      plannedBudget: Object.fromEntries(Object.entries(budget).filter(([, value]) => typeof value === 'number')
        .map(([key, value]) => [key, Number((value / Math.max(pipeline.length, 1)).toFixed(3))]))
    }))
  };
}

async function createExecutionRun(db, context) {
  return withTransaction(db, () => createBoundExecutionRun(db, context));
}

async function createBoundExecutionRun(db, context) {
  const contractRecord = context.contractRecord || await strategyContracts.getLatestContract(db, context.agentId);
  if (!contractRecord) throw new Error(`No strategy contract for agent ${context.agentId}`);
  if (context.missionId) {
    await require('./gvxMissionProvenance').requireAgentScope(db, context.agentId);
  }
  const plan = compileExecutionPlan(contractRecord.contract, context.budget);
  const id = `strategy_run_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  await db.run(
    `INSERT INTO strategy_execution_runs (id, agent_id, contract_id, contract_version, status, budget_json, metrics_json)
     VALUES (?, ?, ?, ?, 'planned', ?, ?)`,
    id, context.agentId, contractRecord.id, contractRecord.version, JSON.stringify(plan.budget),
    JSON.stringify(initialMetrics(plan.budget))
  );
  await require('../db/migrations/migrateExecutionAuthorityV2')
    .registerRun(db, id, Boolean(context.missionId));
  for (const step of plan.steps) {
    await db.run(
      `INSERT INTO strategy_execution_steps (id, run_id, sequence, stage_key, strategy_ids_json, planned_budget_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      `${id}_step_${step.sequence + 1}`, id, step.sequence, step.stageKey,
      JSON.stringify(step.strategyIds), JSON.stringify(step.plannedBudget)
    );
  }
  const workerBinding = await require('./biologicalWorkerStore').bindRun(db, { ...context, id, contractRecord, budget: plan.budget });
  const missionBinding = await require('./gvxMissionProvenance')
    .bindRun(db, { ...context, id, contractRecord, budget: plan.budget, workerBinding });
  if (context.missionId && !missionBinding?.eventId) {
    throw Object.assign(new Error('Mission run binding was not persisted.'), { code: 'GVX_RUN_BINDING_REQUIRED' });
  }
  await require('./metacognitiveForecastService').captureSafe(db, { runId: id, agentId: context.agentId });
  return events.getRun(db, id);
}

function initialMetrics(budget) {
  return { tokens: 0, costUsd: require('./experimentalBudgetContract').enabled(budget) ? null : 0,
    latencyMs: 0, events: 0 };
}

async function fallbackAfterProgress(db, progress, agentId) {
  if (!progress.failed && !progress.guardrailReason) return null;
  try {
    const adaptation = require('./strategyAdaptationService');
    return await adaptation.useFallbackStrategyIfPrimaryFailed(db, agentId);
  } catch (error) {
    return { changed: false, error: error.message };
  }
}

async function calibrateSelfModel(db, runId) {
  try {
    await selfModel.calibrate(db, runId);
  } catch (_) {}
}

async function sustainReverberation(db, agentId, event) {
  try {
    await require('./reverberationService').updateFromEvent(db, agentId, event);
  } catch (_) {}
}

async function observeCompletedWorkerRoute(db, saved) {
  if (saved.run.status !== 'completed' || saved.biologicalReceipt?.result?.verified !== true
      || saved.biologicalReceipt?.budgetAssessment?.satisfied !== true) {
    return { status: 'refused', reason: 'verified_worker_receipt_required' };
  }
  try {
    return await require('./routeMissionOutcomeBridge').ingestWithTrace(db, saved.run.id);
  } catch (error) {
    return { status: 'error', code: error.code || 'ROUTE_OBSERVATION_FAILED' };
  }
}

async function observeCausalOutcome(db, saved, event) {
  try {
    return await require('./causalLoopExecutionBridge').observe(db, {
      run: saved.run, biologicalReceipt: saved.biologicalReceipt, event
    });
  } catch (error) {
    return { status: 'error', code: error.code || 'CAUSAL_LOOP_OBSERVATION_FAILED' };
  }
}

async function recordExecutionEvent(db, agentId, event) {
  event = await require('./terminalQualityEvidence').attach(db, { agentId, event });
  const saved = await require('./missionProtocols/runtime').recordEvent(db, { agentId, event,
    apply: () => biologicalWorkers.record(db, { agentId, event,
      apply: () => progress.recordExecutionEvent(db, agentId, event) }) });
  if (!saved) return null;
  const metacognitiveOutcome = await observeMetacognitiveOutcome(db, saved, event);
  if (saved.duplicate) {
    const causalLearning = await observeCausalOutcome(db, saved, event);
    const negativeOutcome = await observeNegativeOutcome(db, saved, event);
    return { ...saved, causalLearning, negativeOutcome, metacognitiveOutcome };
  }
  const fallback = await fallbackAfterProgress(db, saved, agentId);
  if (['completed', 'failed', 'blocked', 'cancelled'].includes(saved.run.status)) {
    await calibrateSelfModel(db, saved.run.id);
    await sustainReverberation(db, agentId, event);
  }
  const routeLearning = await observeCompletedWorkerRoute(db, saved);
  const causalLearning = await observeCausalOutcome(db, saved, event);
  const negativeOutcome = await observeNegativeOutcome(db, saved, event);
  const survival = await observeSurvivalEvent({ db, agentId, event, run: saved.run });
  return { run: saved.run, halt: saved.halt, reason: saved.reason, fallback, survival,
    authorityRefusal: saved.authorityRefusal || null,
    duplicate: saved.duplicate === true, biologicalReceipt: saved.biologicalReceipt || null,
    routeLearning, causalLearning, negativeOutcome, metacognitiveOutcome };
}

async function observeMetacognitiveOutcome(db, saved, event) {
  try { return await require('./metacognitiveForecastService').observe(db, { run: saved.run, event }); }
  catch (error) { return { status: 'unavailable', reason: error.code || 'forecast_resolution_unavailable' }; }
}

async function observeNegativeOutcome(db, saved, event) {
  if (!require('./terminalOutcomeEvidence').FAILURE_EVENTS.has(event?.eventType)) {
    return { status: 'not_applicable' };
  }
  if (!saved?.biologicalReceipt) return { status: 'refused', reason: 'verified_worker_receipt_required' };
  try {
    return await require('./terminalNegativeOutcomeMemory').record(db, {
      run: saved.run, biologicalReceipt: saved.biologicalReceipt, event
    });
  } catch (error) {
    return { status: 'error', code: error.code || 'TERMINAL_NEGATIVE_MEMORY_FAILED' };
  }
}

async function observeSurvivalEvent({ db, agentId, event, run }) {
  const metrics = run.metrics || {};
  const payload = event.payload || {};
  try {
    return await survivalState.observe(db, agentId, {
      tokens: metrics.tokens,
      activeWorkers: payload.activeWorkers ?? metrics.workersActive ?? 0,
      recentFailures: payload.recentFailures ?? (['failed', 'blocked', 'cancelled'].includes(run.status) ? 1 : 0),
      uncertainty: payload.uncertainty,
      threatLevel: payload.threatLevel,
      integrity: payload.integrity,
      workspaceId: payload.workspaceId
    });
  } catch (error) {
    return { recorded: false, code: error.code || 'SURVIVAL_OBSERVATION_FAILED', error: error.message };
  }
}

async function evaluateAeisPromotion(db, request) {
  const { promotion, id } = request;
  const native = await require('./epistemic/nativeOracleGate').forPromotion(db, {
    runId: id, agentId: promotion.agentId, report: promotion.report });
  if (native) return native.gateContext.aeisEvaluation;
  const workspace = await db.get(
    'SELECT w.id, w.path, w.organization_id, w.project_id FROM agents a JOIN workspaces w ON w.id = a.workspace_id WHERE a.id = ?',
    promotion.agentId,
  );
  if (!workspace?.path) throw new Error(`Execution run ${id} has no trusted workspace for AEIS verification.`);
  const scopeId = [workspace.organization_id || 'local', workspace.project_id || 'local', workspace.id].join(':');

  let aeisEvaluation = null;
  const immuneMemory = await immuneMemoryRepository.load(db, scopeId);
  try {
    aeisEvaluation = await evaluateReportWithAeis(promotion.report, {
      domain: promotion.contract?.problem_profile?.domain || 'general',
      trustedVerifierDigests: listVerifierDigests(),
      immuneMemory,
      db,
      multiProviderEnabled: promotion.contract?.problem_profile?.multi_provider_verification === true,
      providerAllowlist: promotion.contract?.problem_profile?.aeis_provider_allowlist || [],
      maxVerifierExecutions: promotion.contract?.problem_profile?.aeis_max_verifier_executions,
      scopeId, runId: id,
      allowedWorkspaceRoot: workspace.path,
    });
  } catch (error) {
    throw new Error(`Execution run ${id} AEIS verification failed: ${error.message}`, { cause: error });
  }
  await require('./epistemic/immuneMemoryOutcome').persistEvaluatedMemory(db, {
    report: promotion.report, domain: promotion.contract?.problem_profile?.domain || 'general',
    evaluation: aeisEvaluation, immuneMemory, runId: id, scopeId,
  });
  await require('./epistemic/epistemicAuthorityState').observeEvaluation(db, {
    evaluation: aeisEvaluation, agentId: promotion.agentId, runId: id, scopeId,
  });
  return aeisEvaluation;
}

async function approveRun(db, id, options) {
  const settings = options || {};
  const journal = require('./promotionExecutionJournal');
  const recovery = require('./promotionExecutionRecovery');
  const authority = require('./missionEnvelopeAuthority');
  const identity = await db.get('SELECT agent_id AS agentId FROM strategy_execution_runs WHERE id = ?', id);
  if (!identity) throw new Error(`Execution run ${id} not found`);
  await authority.assertRun(db, { agentId: identity.agentId, runId: id });
  const reserved = await journal.read(db, id);
  if (reserved) return recovery.resume(db, reserved, settings);
  const row = await db.get('SELECT * FROM strategy_execution_runs WHERE id = ?', id);
  if (row.status !== 'awaiting_approval') throw new Error(`Execution run ${id} is not awaiting approval`);
  const promotion = await promotionGate.loadPromotionContext(db, row, settings);
  const binding = await journal.runBinding(db, id);
  promotion.workspaceId = binding.workspace_id;
  promotion.organizationId = binding.organization_id;
  promotion.projectId = binding.project_id;
  await require('./epistemic/epistemicAuthorityState').assertAuthority(db, promotion.agentId);
  if (!promotion.report) throw new Error(`Execution run ${id} cannot be promoted without an evidence report.`);
  const receipt = promotionGate.assertApprovalProof(promotion, settings, id);
  await promotionGate.assertPromotionContainment(db, promotion, settings);
  const aeisEvaluation = await evaluateAeisPromotion(db, { promotion, id });
  promotion.aeisAssemblyId = aeisEvaluation.persistedAssemblyId;
  const gateContext = promotionGate.buildGateContext({ promotion, options: settings, receipt, aeisEvaluation });
  const native = await require('./epistemic/nativeOracleGate').forPromotion(db, {
    runId: id, agentId: promotion.agentId, report: promotion.report });
  if (native) Object.assign(gateContext, native.gateContext);
  const model = await selfModel.load(db, promotion.agentId, { mission: settings });
  selfModel.assertPromotionConstraints(model, gateContext);
  promotionGate.assertPromotionGate(promotion.contract, gateContext);
  const effectObservation = promotion.contract?.mission_outcome?.effectObservation;
  if (effectObservation) {
    gateContext.effectObservationIntent = {
      metric: effectObservation.metric,
      horizon: effectObservation.horizon,
      environment: effectObservation.environment,
      recordedAt: new Date().toISOString()
    };
  }
  gateContext.promotionEvidenceDecision = await require('./promotionEvidenceDossierService')
    .assertRequired(db, { runId: id, agentId: promotion.agentId, contract: promotion.contract,
      dossierId: settings.promotionDossierId, expectedClaims: promotion.report.claims });
  const primitives = events.resolveStagePrimitives('conditional_promotion', promotion.contract.strategy_portfolio);
  await promotionGate.assertProtocolPromotion(db, { promotion, gateContext });
  const saved = await journal.reserve(db, { promotion, gateContext, options: settings, primitives });
  return recovery.resume(db, saved, settings);
}

async function getPromotionApprovalDigest(db, id, options = {}) {
  const journal = await require('./promotionExecutionJournal').read(db, id);
  if (journal?.payload?.promotion?.approvalDigest) return journal.payload.promotion.approvalDigest;
  const row = await db.get('SELECT * FROM strategy_execution_runs WHERE id = ?', id);
  if (!row) throw new Error(`Execution run ${id} not found`);
  if (!['awaiting_approval', 'completed'].includes(row.status)) {
    throw new Error(`Execution run ${id} is not awaiting approval`);
  }
  const promotion = await promotionGate.loadPromotionContext(db, row, options);
  return promotion.approvalDigest;
}

module.exports = {
  createExecutionRun,
  hydrateRun: (db, row) => events.hydrateRun(db, row),
  recordExecutionEvent,
  executeStepPrimitives: (db, agentId, options) => events.executeStepPrimitives(db, agentId, options),
  executePipelineWithFeedback: (primitives, context) => require('./strategyExecutionAdapter').executePipelineWithFeedback(primitives, context),
  executePrimitive: (primitive, context) => require('./strategyExecutionAdapter').executePrimitive(primitive, context),
  approveRun,
  getPromotionApprovalDigest,
  getRun: (db, id) => events.getRun(db, id),
  getLatestRun: (db, agentId) => events.getLatestRun(db, agentId),
  listRuns: (db, agentId, requestedLimit) => events.listRuns(db, agentId, requestedLimit),
  MAX_RUN_LIST_LIMIT: events.MAX_RUN_LIST_LIMIT,
  parseRun: (row, steps) => events.parseRun(row, steps || []),
  compileExecutionPlan,
  metricDelta: (payload) => events.metricDelta(payload || {}),
  normalizedBudget,
  unfinishedPhaseReason: (steps, index) => events.unfinishedPhaseReason(steps, index),
  primitiveFailureReason: (step, result) => events.primitiveFailureReason(step, result),
  resolveStagePrimitives: (stageKey, portfolio, options) => events.resolveStagePrimitives(stageKey, portfolio, options),
  STAGE_PRIMITIVE_MAP: events.STAGE_PRIMITIVE_MAP,
  get strategyExecutionAdapter() { return require('./strategyExecutionAdapter'); }
};
