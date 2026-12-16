'use strict';

const { randomUUID } = require('node:crypto');
const { validateConfig } = require('./synthesis/processCampaignAdapter');
const { proposeShadowTrial } = require('./organizationHypothesisExperiment');
const { sha } = require('./morphogenesisPairedOutcomeEvidence');
const { settleEpoch } = require('./morphogenesisEpochBudget');
const { executeTrial } = require('./shadowTrialExecution');
const { recordPairedOutcome } = require('./morphogenesisPairedOutcomeProducer');
const { withTransaction } = require('../../db');

const hosts = new WeakMap();
const schema = `CREATE TABLE IF NOT EXISTS morphogenesis_shadow_trials (
  scope_key TEXT PRIMARY KEY, trial_id TEXT NOT NULL UNIQUE, sample_key TEXT NOT NULL UNIQUE,
  candidate_id TEXT NOT NULL, reserved_tokens INTEGER NOT NULL, status TEXT NOT NULL,
  prediction_json TEXT, outcome_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

function required(text) {
  return typeof text === 'string' && text.trim().length > 0;
}

function scopeKey(scope) {
  const identity = [scope.organizationId, scope.projectId, scope.missionId];
  return identity.every(required) ? sha(identity) : null;
}

function validTask(task) {
  return [task.taskId, task.taskFamily, task.modelId, task.toolPolicyHash].every(required)
    && Number.isSafeInteger(task.seed) && ['train', 'validation'].includes(task.split);
}

function pinnedNode(adapter) {
  return adapter.command === process.execPath && adapter.args.length === 0
    && adapter.evidenceScope === 'native-runtime';
}

function checkLimits(limits, task) {
  const bounds = [limits.maxTokens, limits.minimumArmTokens, limits.verifierTokens, limits.latencyBudgetMs];
  if (!bounds.every(value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647)
    || limits.verifierTokens < 3 || !validTask(task)) throw new Error('Invalid shadow trial contract.');
}

function checkHost(config) {
  const { limits, runtime, verifier, task } = config;
  checkLimits(limits, task);
  validateConfig(runtime, 'shadow-arm');
  validateConfig(verifier, 'shadow-verifier');
  if (runtime.artifactSha256 === verifier.artifactSha256 || runtime.environment
    || ![runtime, verifier].every(pinnedNode)
    || Object.keys(verifier.environment || {}).some(key => key !== 'GENOS_EPISTEMIC_RECEIPT_SECRET')) {
    throw new Error('Independent pinned shadow runtime and verifier required.');
  }
}

// Only the embedding host can bind executable adapters. Never serialize them into a mission.
function registerShadowTrial(db, scope, config) {
  const key = scopeKey(scope);
  if (!key) throw new Error('A tenant-bound mission is required.');
  const copy = structuredClone(config);
  checkHost(copy);
  if (!hosts.has(db)) hosts.set(db, new Map());
  const bindings = hosts.get(db);
  if (bindings.has(key)) throw new Error('Shadow trial already registered.');
  bindings.set(key, copy);
  return () => { if (bindings.get(key) === copy) bindings.delete(key); };
}

function resolveTrial(input, adaptation) {
  const { state, reservation } = input;
  const bindings = hosts.get(state.db);
  if (!bindings || adaptation.reason !== 'selector_no_change') return null;
  const { organizationId, projectId, normalizedMission: mission } = state;
  const scope = { organizationId, projectId, missionId: mission.missionId };
  const key = scopeKey(scope);
  const host = bindings.get(key);
  if (!host || scopeKey(state.checkpointScope || {}) !== key || mission.morphogenesisPolicy?.adaptive === false) return null;
  const policy = adaptation.decision.policy;
  const plan = proposeShadowTrial(policy, host.limits);
  if (!plan || plan.missionId !== scope.missionId || plan.budget.totalTokens > reservation.reservedTokens) return null;
  const source = policy.portfolio.candidates.find(item => item.id === plan.candidate.candidateId);
  return { db: state.db, scope, key, host, plan, prompt: policy.mission, kinds: source.workerKinds,
    trialId: randomUUID() };
}

function sampleKey(trial) {
  const { task } = trial.host;
  return sha([trial.scope.organizationId, trial.scope.projectId, trial.plan.candidate.candidateId,
    task.taskId, task.modelId, task.seed, task.replicationId || null]);
}

async function claim(trial) {
  await trial.db.exec(schema);
  const result = await trial.db.run(`INSERT OR IGNORE INTO morphogenesis_shadow_trials
    (scope_key,trial_id,sample_key,candidate_id,reserved_tokens,status) VALUES (?,?,?,?,?,'claimed')`,
  trial.key, trial.trialId, sampleKey(trial), trial.plan.candidate.candidateId, trial.plan.budget.totalTokens);
  return result.changes === 1;
}

function charge(input, amount) {
  const { reservation, state } = input;
  const budget = settleEpoch(reservation.budget, reservation.epoch, 'shadow_trial_reserved');
  state.epochBudget = { ...budget, remaining: budget.remaining + reservation.reservedTokens - amount };
}

async function finish(trial, result) {
  const saved = await trial.db.run(`UPDATE morphogenesis_shadow_trials SET status=?,outcome_id=?
    WHERE trial_id=? AND status='claimed'`, result.status, result.outcomeId || null, trial.trialId);
  if (saved.changes !== 1) throw new Error('Shadow trial state diverged.');
}

async function persistPair(trial, observation) {
  return withTransaction(trial.db, async () => {
    const recorded = await recordPairedOutcome(trial.db, observation);
    const result = { status: 'recorded', outcomeId: recorded.outcomeId, transitionId: recorded.transitionId };
    await finish(trial, result);
    return result;
  });
}

async function runClaimed(trial) {
  try {
    return await persistPair(trial, await executeTrial(trial));
  } catch (error) {
    const result = { status: 'unverified', reason: error.code || 'shadow_execution_failed' };
    try { await finish(trial, result); }
    catch { return { status: 'recovery_required' }; }
    return result;
  }
}

async function existingClaim(input, trial) {
  const row = await trial.db.get(`SELECT trial_id, reserved_tokens, candidate_id, outcome_id
    FROM morphogenesis_shadow_trials WHERE scope_key=?`, trial.key);
  if (!row) return { status: 'duplicate_sample', chargedTokens: 0 };
  const chargedTokens = Math.min(row.reserved_tokens, input.reservation.reservedTokens);
  charge(input, chargedTokens);
  return { status: 'already_claimed', chargedTokens, trialId: row.trial_id,
    candidateId: row.candidate_id, outcomeId: row.outcome_id };
}

async function runShadowTrial(input, adaptation) {
  const trial = resolveTrial(input, adaptation);
  if (!trial) return null;
  const summary = { candidateId: trial.plan.candidate.candidateId, promoted: false };
  if (!await claim(trial)) return { ...summary, ...await existingClaim(input, trial) };
  const chargedTokens = trial.plan.budget.totalTokens;
  charge(input, chargedTokens);
  trial.plan.budget.reservationStatus = 'reserved';
  adaptation.decision.shadowExperiment = trial.plan;
  const result = await runClaimed(trial);
  return { ...summary, trialId: trial.trialId, chargedTokens, ...result };
}

module.exports = { registerShadowTrial, runShadowTrial };
