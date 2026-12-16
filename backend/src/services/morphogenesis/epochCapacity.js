'use strict';

const controller = require('./morphogenesisEpochBudget');
const recruitment = require('./morphogenesisEpochRecruitment');
const { profileWorker } = require('../workerTokenBudgetPolicy');

function margin(profile, tokens) {
  const maximum = Number(profile.maximumTokens);
  if (!Number.isSafeInteger(maximum) || !Number.isSafeInteger(tokens) || tokens < 0) return 0;
  return Math.max(0, maximum - tokens);
}

function describeProfile(profile, index, input) {
  const initialTokens = input.initial.workerTokens[index];
  const capacity = margin(profile, initialTokens);
  const firstTrancheLimit = Math.min(capacity, initialTokens || 0, profile.runtimeMaximumTokens ?? capacity);
  return { index, workerKind: profile.workerKind, role: profile.role, initialTokens,
    maximumTokens: profile.maximumTokens, capacity, firstTrancheLimit, eligible: firstTrancheLimit >= input.minimum };
}

function unavailable(input, eligible) {
  if (!input.admitted) return 'initial_budget_not_admitted';
  if (!input.initial.workerCount) return 'no_dispatched_workers';
  const budget = controller.createEpochBudget(input.available, input.epochPolicy, input.minimum);
  if (budget.maxEpochs === 0) return 'epoch_limit_reached';
  if (!eligible.length) return 'no_profile_meets_minimum_tranche';
  if (input.available < input.minimum) return 'budget_below_minimum_tranche';
  return null;
}

// A funding envelope, never a choice of winners. Evidence determines their identities later.
function preview(input) {
  const profiles = input.profiles.map((profile, index) => describeProfile(profile, index, input));
  const eligible = profiles.filter(item => item.eligible).map(item => item.capacity).sort((a, b) => b - a);
  const reason = unavailable(input, eligible);
  const state = { normalizedMission: { morphogenesisPolicy: input.epochPolicy } };
  const slots = Math.ceil(profiles.length / 2);
  const preferred = recruitment.preferredCohortSize(state, slots);
  const count = Math.min(preferred, slots, Math.floor(input.available / input.minimum));
  const limits = reason ? [] : eligible.slice(0, count);
  const continuationTokens = Math.min(input.available, limits.reduce((sum, limit) => sum + limit, 0));
  const budget = controller.createEpochBudget(continuationTokens, input.epochPolicy, input.minimum);
  const first = recruitment.reserveCohortBudget(budget, limits.length, controller);
  return { limits, epochPreflight: {
    canFundEpoch: first.status === 'reserved', reason: reason || first.reason,
    initialTokens: input.initial.pool, continuationTokens, recoveryTokens: input.available - continuationTokens,
    minimumTokens: input.minimum, eligibleWorkers: eligible.length, firstEpochWorkers: first.targetWorkerCount,
    profiles
  } };
}

function bindCapacity(budget, plan, workers) {
  const preview = plan.tokenPolicy.rounds.epochPreflight;
  if (!preview) return budget;
  const entries = workers.map((worker, index) => {
    const profile = preview.profiles[index];
    const tokens = worker.executionBudget?.tokens ?? profile.initialTokens;
    return [worker.agentId, profile.eligible ? Math.min(profile.capacity, margin(profile, tokens)) : 0];
  });
  return { ...budget, remainingByWorker: Object.fromEntries(entries) };
}

function trancheLimit(worker, remaining) {
  const resources = worker?.workerContract?.resources;
  if (!resources) return remaining;
  if (resources.executionMode === 'deterministic' || !Number.isSafeInteger(resources.maxTokens)) return 0;
  return Math.min(remaining, resources.maxTokens);
}

function existingLimit(state, id) {
  return trancheLimit(state.workers.get(id), state.epochBudget.remainingByWorker[id]);
}

function selectFundable(input, continuation) {
  const { state, completed, selectRoundSurvivors, orchestratorId } = input;
  const budget = state.epochBudget;
  if (!budget.remainingByWorker) return selectRoundSurvivors(completed, continuation, orchestratorId);
  const eligible = completed.filter(worker => existingLimit(state, worker.agentId) >= budget.minimum);
  const preferred = recruitment.preferredCohortSize(state, continuation.survivorCount);
  const survivorCount = Math.min(continuation.survivorCount, preferred, Math.floor(budget.remaining / budget.minimum));
  return selectRoundSurvivors(eligible, { ...continuation, survivorCount }, orchestratorId);
}

function newWorkerLimit(worker, policy) {
  const minimum = policy.minimumWorkerTokensExplicit ? policy.minimumWorkerTokens : undefined;
  const profile = profileWorker(worker, minimum);
  return profile.runtimeCeilingExceeded || profile.runtimeMaximumTokens === 0 ? 0 : profile.maximumTokens;
}

function enforceLimits(input, adaptation, funded) {
  const budget = input.reservation.budget;
  if (!budget.remainingByWorker) return true;
  const limits = funded.survivors.map(worker => adaptation.cohortBlueprint
    ? newWorkerLimit(worker, input.state.plan.tokenPolicy) : existingLimit(input.state, worker.agentId));
  if (!limits.every(limit => Number.isSafeInteger(limit) && limit >= budget.minimum)) return false;
  const tokens = funded.workerTokens;
  if (tokens.every((value, index) => value <= limits[index])) return true;
  if (adaptation.receipt?.resourceAllocationEffect?.status === 'applied'
    || adaptation.decision?.challenge?.status === 'challenge_authorized') return false;
  const capped = tokens.map((value, index) => Math.min(value, limits[index]));
  funded.workerTokens = require('../tokenAllocationService').fillToward(capped, limits,
    tokens.reduce((sum, value) => sum + value, 0)).funded;
  return true;
}

function debitWorkers(budget, input, tokens) {
  if (!budget.remainingByWorker) return budget;
  const remaining = { ...budget.remainingByWorker };
  for (const [index, survivor] of input.survivors.entries()) {
    const id = survivor.agentId;
    const limit = input.cohort ? newWorkerLimit(input.state.workers.get(id), input.state.plan.tokenPolicy) : remaining[id];
    const amount = tokens[index];
    const ceiling = trancheLimit(input.state.workers.get(id), limit);
    if (!Number.isSafeInteger(ceiling) || !Number.isSafeInteger(amount) || amount < budget.minimum || amount > ceiling) {
      throw new Error('MORPHOGENESIS_WORKER_BUDGET_EXCEEDED');
    }
    remaining[id] = limit - amount;
  }
  return { ...budget, remainingByWorker: remaining };
}

module.exports = { preview, bindCapacity, selectFundable, enforceLimits, debitWorkers };
