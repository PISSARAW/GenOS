'use strict';

const { workerPolicy } = require('./workerPolicyService');
const { hasNativeMethod } = require('./workerExecutorRegistry');
const DEFAULT_WORKER_TOKEN_LIMIT = 8000;
const COMMUNICATING_WORKER_TOKEN_LIMIT = 40000;

function requiresCommunication(mission) {
  const policy = mission.coordinationPolicy || mission.coordination_policy || {};
  const cadence = policy.communicationCadence || policy.communication_cadence;
  return mission.communicationRequired === true || mission.organization === 'cross_functional_pod'
    || String(cadence || '').toLowerCase() === 'continuous_sync';
}

function qualityMaximum(policy, mission, ordinary) {
  const quality = mission.qualityElevation ?? mission.workerContract?.qualityElevation;
  const allocated = Number(mission.executionBudget?.tokens ?? mission.execution_budget?.tokens);
  if (!quality || !policy.maxQualityTokens || !Number.isSafeInteger(allocated) || allocated <= 0) return ordinary;
  const maximum = Math.min(policy.maxQualityTokens, allocated, Number(quality.budgetMaxTokens));
  return Number.isSafeInteger(maximum) && maximum > 0 ? maximum : ordinary;
}

function qualityAllocation(mission) {
  const quality = mission.qualityElevation ?? mission.workerContract?.qualityElevation;
  const allocated = Number(mission.executionBudget?.tokens ?? mission.execution_budget?.tokens);
  return quality && Number.isSafeInteger(allocated) && allocated > 0 ? { qualityTokenAllocation: allocated } : {};
}

function timeAllocation(mission) {
  const requested = mission.timeoutMs ?? mission.executionBudget?.latencyMs;
  if (requested === undefined) return {};
  const duration = Number(requested);
  if (!Number.isSafeInteger(duration) || duration <= 0 || duration > 24 * 60 * 60 * 1000) {
    throw Object.assign(new Error('Worker time allocation must be positive and bounded by twenty-four hours.'), {
      code: 'INVALID_WORKER_TIME_ALLOCATION' });
  }
  return { timeoutMs: duration };
}

function tokenCeiling(policy, mission, native) {
  if (native) return 0;
  const requested = Number(mission.workerTokenLimit);
  const baseMaximum = policy.maxTokens ?? DEFAULT_WORKER_TOKEN_LIMIT;
  const ordinaryMaximum = requiresCommunication(mission)
    ? Math.max(baseMaximum, COMMUNICATING_WORKER_TOKEN_LIMIT) : baseMaximum;
  const policyMaximum = qualityMaximum(policy, mission, ordinaryMaximum);
  const maximum = Number.isFinite(requested) && requested > 0
    ? policyMaximum : Math.min(policyMaximum, DEFAULT_WORKER_TOKEN_LIMIT);
  return Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), maximum) : maximum;
}

function delegationCeiling(policy, mission) {
  const policyMaximum = Number(policy.maxTokens);
  const maximum = Number.isSafeInteger(policyMaximum) && policyMaximum > 0 ? Math.min(policyMaximum, 10000) : 10000;
  const allocation = mission.delegatedTokenLimit ?? mission.workerTokenLimit;
  if (allocation === undefined) return 0;
  const requested = Number(allocation);
  return Number.isFinite(requested) && requested >= 0 ? Math.min(Math.floor(requested), maximum) : 0;
}

function workerResources(kind, mission = {}) {
  const policy = workerPolicy(kind);
  const native = policy.executionMode === 'deterministic' || hasNativeMethod(kind, mission.methodContract?.methodId);
  const requestedTime = Number(mission.timeoutMs || mission.executionBudget?.latencyMs);
  const baseTimeMs = policy.maxTimeMs ?? 300000;
  const maxTimeMs = Number.isFinite(requestedTime) && requestedTime > baseTimeMs ? requestedTime : baseTimeMs;
  return { maxTokens: tokenCeiling(policy, mission, native),
    ...(kind === 'sub_orchestrator' && native ? { maxDelegatedTokens: delegationCeiling(policy, mission) } : {}),
    maxTimeMs, maxCpuMs: policy.maxCpuMs ?? maxTimeMs,
    executionMode: native ? 'deterministic' : 'model' };
}

module.exports = { workerResources, qualityAllocation, timeAllocation };
