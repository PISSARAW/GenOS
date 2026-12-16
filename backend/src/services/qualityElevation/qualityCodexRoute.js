'use strict';

const experimental = require('../experimentalBudgetContract');
const { fail } = require('./qualityContract');

function requested(mission) {
  return mission.executor === 'codex'
    && Boolean(mission.workerContract?.qualityElevation || mission.qualityElevation);
}

function supported(mission) {
  const runtime = mission.qualityRuntime || mission.workerContract?.qualityRuntime || {};
  const contract = mission.workerContract?.qualityElevation || mission.qualityElevation;
  return requested(mission) && experimental.enabled(mission.executionBudget)
    && contract.profile !== 'code' && mission.localCodeWorker !== true
    && !['control', 'observe'].includes(mission.continuousExecution?.mode)
    && explicitRoutes(runtime);
}

function explicitRoutes(runtime) {
  return /^codex:\/\/[^\s]+$/.test(runtime.generatorModel || '')
    && Array.isArray(runtime.reviewers) && runtime.reviewers.length > 0
    && runtime.reviewers.every(reader => /^codex:\/\/[^\s]+$/.test(reader.model || ''));
}

function assertSupported(mission) {
  if (!supported(mission)) throw fail('GQEL_CODEX_CONFIGURATION_REQUIRED',
    'Codex quality requires explicit codex:// generator/review routes, a text artifact, and experimental token/duration accounting with unknown USD cost.');
}

async function generate(ctx) {
  assertSupported(ctx.mission);
  if (!/^codex:\/\/[^\s]+$/.test(ctx.workerModel || '')) {
    throw fail('GQEL_MODEL_MISMATCH', 'Codex quality cannot substitute another provider.');
  }
  if (!ctx.executionRun?.id) throw fail('WORKER_EXECUTION_RUN_REQUIRED', 'Codex quality requires a native execution run.');
  await require('../missionEnvelopeAuthority').assertRun(ctx.db, {
    agentId: ctx.mission.agentId, runId: ctx.executionRun.id, mission: ctx.mission
  });
  return require('./qualityCodexSession').generate(ctx);
}

module.exports = { requested, supported, assertSupported, generate };
