'use strict';

const { autonomousRounds } = require('../agentOrchestrationState');
const epochBudget = require('../morphogenesis/morphogenesisEpochBudget');
const recovery = require('../morphogenesis/morphogenesisEpochRecovery');

async function registerAutonomousRound(ctx, workers) {
  if (ctx.autonomyPlan.trinity?.activated || !hasContinuation(ctx, workers)) return;
  const { agentId, autonomyPlan } = ctx;
  const normalized = await require('../morphogenesis/shadowTrialHost').bindRound(ctx);
  const budget = epochBudget.createEpochBudget(continuationPool(autonomyPlan),
    normalized.morphogenesisPolicy || autonomyPlan.tokenPolicy.epochPolicy || {},
    autonomyPlan.tokenPolicy.minimumWorkerTokens || 1);
  const state = { orchestratorId: agentId, plan: autonomyPlan, db: ctx.db, checkpointScope: scopeOf(normalized, agentId),
    organizationId: normalized.organizationId || null, projectId: normalized.projectId || null,
    normalizedMission: normalized, workerIds: new Set(workers.map(worker => worker.agentId)),
    workers: new Map(workers.map(worker => [worker.agentId, worker])), results: new Map(), epoch: 0,
    epochBudget: require('../morphogenesis/epochCapacity').bindCapacity(budget, autonomyPlan, workers), advanced: false };
  autonomousRounds.set(agentId, state);
  await recovery.registerInitialRound(state);
}

function hasContinuation(ctx, workers) {
  const count = ctx.autonomyPlan.tokenPolicy.rounds?.continuation?.survivorCount;
  return workers.length > 0 && Number.isInteger(count) && count > 0;
}

function continuationPool(plan) {
  return plan.tokenPolicy.rounds?.continuation?.pool || 0;
}

function scopeOf(mission, fallback) {
  return { missionId: mission.missionId || fallback,
    organizationId: mission.organizationId || null, projectId: mission.projectId || null };
}

function emitEpochPreflight(ctx, bound) {
  const { tokenPolicy, trinity } = ctx.autonomyPlan;
  const preview = tokenPolicy?.rounds?.epochPreflight;
  if (!preview || trinity?.activated) return;
  const report = bound.admissionBlocked ? { ...preview, canFundEpoch: false,
    reason: bound.binding.reason, firstEpochWorkers: 0, continuationTokens: 0 } : preview;
  const detail = report.canFundEpoch
    ? 'An adaptive epoch is fundable, subject to completed evidence and admission.'
    : 'Adaptive epoch unavailable: ' + report.reason + '.';
  require('../agentOrchestrationState').emit(ctx.agentId, 'MORPHOGENESIS_EPOCH_PREFLIGHT',
    'BUDGET_GUARD', detail, { ...report, orchestratorReserveTokens: tokenPolicy.orchestratorReserveTokens },
    report.canFundEpoch ? 'info' : 'warning');
}

module.exports = { registerAutonomousRound, emitEpochPreflight };
