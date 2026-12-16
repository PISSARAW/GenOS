'use strict';

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { executeProcessAdapter } = require('./synthesis/processCampaignAdapter');
const { isVerifiedReceipt } = require('../trinityEvidenceAudit');
const evidence = require('./morphogenesisPairedOutcomeEvidence');
const producer = require('./morphogenesisPairedOutcomeProducer');
const calibration = require('./morphogenesisSelectorCalibration');
const transitions = require('./morphogenesisTransitionReceipt');

function check(valid, code) {
  if (!valid) throw Object.assign(new Error(code), { code: 'SHADOW_' + code });
}

function contract(trial) {
  const { task, limits } = trial.host;
  return { taskId: task.taskId, taskFamily: task.taskFamily, seed: task.seed, modelId: task.modelId,
    evaluationDomain: task.evaluationDomain, replicationId: task.replicationId,
    toolPolicyHash: task.toolPolicyHash, latencyBudgetMs: limits.latencyBudgetMs };
}

function requestFor(trial, step) {
  const workspaceId = trial.trialId + ':' + step.workspace;
  const body = { schema: 'genos.morphogenesis.shadow-request/v1', ...contract(trial),
    conditionId: step.workspace === 'verifier' ? 'shadow-verifier' : 'shadow-arm',
    phase: step.phase, workspaceId, attemptId: trial.trialId + ':' + step.phase,
    mission: trial.prompt, trialId: trial.trialId, budgetTokens: step.tokens,
    productionAuthorized: false, ...step.data };
  return { ...body, inputHash: evidence.sha(body) };
}

function validateUsage(result, request) {
  const metrics = result.adapterReceipt.metrics;
  check(result.realExecution && !result.budgetExceeded, 'BUDGET_OR_EXECUTION');
  check(Number.isSafeInteger(metrics.tokens) && Number.isFinite(metrics.latencyMs)
    && metrics.latencyMs <= request.latencyBudgetMs && Number.isFinite(metrics.cost), 'USAGE');
}

function confinedAdapter(adapter, cwd, verifier) {
  const permissions = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission';
  const reads = [cwd, adapter.artifactPath, path.resolve(__dirname, '..')];
  if (verifier) {
    reads.push(require.resolve('../../../../spec/morphogenesis-universal-proof-v1.json'));
    const manifest = require('../verifierImplementationManifest').implementationManifest();
    for (const source of manifest.sources.filter(item => item.path.startsWith('..'))) {
      reads.push(path.resolve(__dirname, '..', source.path));
    }
  }
  return { ...adapter, cwd, args: [permissions, '--allow-fs-write=' + cwd,
    ...reads.map(file => '--allow-fs-read=' + file)] };
}

async function invoke(trial, step) {
  const request = requestFor(trial, step);
  const adapter = step.workspace === 'verifier' ? trial.host.verifier : trial.host.runtime;
  const cwd = trial.paths[step.workspace];
  const startedAt = new Date().toISOString();
  const config = confinedAdapter(adapter, cwd, step.workspace === 'verifier');
  const result = await executeProcessAdapter({ config, request });
  validateUsage(result, request);
  return { request, startedAt, metrics: result.metrics, value: result.candidate };
}

async function verify(trial, phase, data) {
  const third = Math.floor(trial.plan.budget.verifierTokens / 3);
  const tokens = phase === 'certify' ? trial.plan.budget.verifierTokens - 2 * third : third;
  const result = await invoke(trial, { phase, workspace: 'verifier', tokens, data });
  return result.value;
}

function independent(receipt, trial) {
  return isVerifiedReceipt(receipt) && receipt.independenceDescriptor.workspaceId === trial.trialId + ':verifier'
    && Date.parse(receipt.checkedAt) <= Date.now();
}

function checkEstimate(prediction) {
  check(Number.isFinite(prediction.predictedGain) && Math.abs(prediction.predictedGain) <= 1
    && Number.isFinite(prediction.predictedCost) && prediction.predictedCost >= 0
    && prediction.predictedCost <= 1, 'ESTIMATE');
}

async function predict(trial) {
  const { task } = trial.host;
  const spec = { id: trial.trialId + ':prediction', candidateId: trial.plan.candidate.candidateId,
    taskId: task.taskId, seed: task.seed, replicationId: task.replicationId, split: task.split };
  const estimate = await verify(trial, 'predict', { spec, plan: trial.plan });
  checkEstimate(estimate);
  const prediction = evidence.observedPrediction({ ...estimate, ...spec });
  const receipt = estimate.receipt;
  check(independent(receipt, trial) && receipt.resultId === spec.id && receipt.checkedAt === prediction.recordedAt
    && receipt.evidenceDigest === evidence.sha(prediction) && Boolean(prediction.method), 'PREDICTION');
  const signed = { ...prediction, receipt };
  const saved = await trial.db.run(`UPDATE morphogenesis_shadow_trials SET prediction_json=?
    WHERE trial_id=? AND status='claimed' AND prediction_json IS NULL`, JSON.stringify(signed), trial.trialId);
  check(saved.changes === 1, 'PREDICTION_NOT_RESERVED');
  return signed;
}

function checkBindings(identity, trial) {
  const { topology, variant } = trial.plan.candidate;
  const kinds = identity.bindings.map(item => item.workerKind).sort();
  check(JSON.stringify(kinds) === JSON.stringify([...trial.kinds].sort()), 'WORKER_KINDS');
  const total = identity.bindings.reduce((sum, item) => sum + item.tokens, 0);
  check(total === identity.totalTokens && total <= trial.plan.budget.candidateTokens, 'ALLOCATION');
  check(identity.bindings.every(item => Number.isSafeInteger(item.tokens) && item.tokens > 0
    && item.topology === topology && item.variant === variant), 'WORKER_BINDING');
}

function checkTransition(receipt, trial) {
  check(transitions.verifyTransitionReceipt(receipt) && receipt.dispatchStatus === 'queued', 'TRANSITION');
  const { identity } = receipt;
  const { candidateId, topology, variant } = trial.plan.candidate;
  check(identity.mission?.missionId === trial.trialId + ':candidate'
    && identity.mission.promptDigest === evidence.sha(trial.prompt).slice(7), 'MISSION');
  check(identity.candidateId === candidateId && identity.admissionTopology === topology
    && identity.admissionVariant === variant && identity.admissionBasis === 'isolated_shadow_trial', 'RECIPE');
  check(!identity.resourceAllocation && !identity.communicationEffect && !identity.rosterEffect, 'MIXED_EFFECT');
  checkBindings(identity, trial);
}

async function runArm(trial, arm) {
  const { request, startedAt, metrics, value } = await invoke(trial, {
    phase: arm.id, workspace: arm.id, tokens: arm.budgetTokens,
    data: { organization: arm.organization, workerKinds: arm.id === 'candidate' ? trial.kinds : undefined }
  });
  check(value?.completed === true && value.output != null, 'INCOMPLETE');
  if (arm.id === 'candidate') checkTransition(value.transitionReceipt, trial);
  else check(!value.transitionReceipt && !value.transitionId, 'CONTROL_CHANGED');
  const attempt = { ...contract(trial), id: request.attemptId, workspaceId: request.workspaceId,
    startedAt, budgetTokens: request.budgetTokens, completed: true, tokens: metrics.tokens,
    latencyMs: metrics.latencyMs, transitionId: value.transitionReceipt?.transitionId || null,
    workerResults: value.workerResults || [] };
  return { attempt, output: value.output, transitionReceipt: value.transitionReceipt };
}

function scored(trial, arm, verdict) {
  check(independent(verdict.oracleReceipt, trial), 'ORACLE');
  return { ...arm.attempt, quality: verdict.quality, oracleReceipt: verdict.oracleReceipt };
}

async function measure(trial) {
  const prediction = await predict(trial);
  const control = await runArm(trial, trial.plan.arms[0]);
  const candidate = await runArm(trial, trial.plan.arms[1]);
  const scores = await verify(trial, 'assess', { control, candidate, prediction, plan: trial.plan });
  const pair = { prediction, control: scored(trial, control, scores.control),
    candidate: scored(trial, candidate, scores.candidate), transitionReceipt: candidate.transitionReceipt };
  const row = producer.buildRow(pair);
  const receipt = await verify(trial, 'certify', { row, evidenceDigest: calibration.digest(row) });
  check(independent(receipt, trial), 'CERTIFICATE');
  return { scope: trial.scope, pair, receipt };
}

async function executeTrial(trial) {
  const paths = {};
  let observation;
  try {
    for (const name of ['control', 'candidate', 'verifier']) {
      paths[name] = await fs.mkdtemp(path.join(os.tmpdir(), 'genos-shadow-'));
    }
    observation = await measure({ ...trial, paths });
  } finally {
    await Promise.all(Object.values(paths).map(folder => fs.rm(folder, { recursive: true, force: true })));
  }
  return observation;
}

module.exports = { executeTrial };
