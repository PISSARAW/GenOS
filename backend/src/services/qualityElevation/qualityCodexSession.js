'use strict';

const { randomUUID } = require('node:crypto');
const authority = require('../experimentalBudgetAuthority');
const store = require('../experimentalBudgetStore');
const invocation = require('./qualityCodexInvocation');
const { fail } = require('./qualityContract');

async function generate(ctx) {
  const scope = ctx.mission.modelBudgetScope, budget = ctx.mission.executionBudget;
  await authority.authorize(ctx.db, { mission: ctx.mission, scope, budget });
  const command = await invocation.create(ctx);
  try { return await execute(ctx, { command, scope, budget }); }
  finally { invocation.cleanup(command); }
}

async function execute(ctx, input) {
  const id = `codex-quality:${randomUUID()}`;
  await store.reserve(ctx.db, { id, scopeId: input.scope.id, agentId: ctx.mission.agentId, tokens: input.budget.tokens });
  const monitor = monitorBudget(ctx, input.scope);
  let complete = false;
  let failure;
  try {
    const result = await require('./qualityCodexProcess').run({ ...input.command, limit: input.budget.tokens, maxOutputTokens: ctx.maxTokens,
      timeoutMs: callTimeout(ctx, input.scope), signal: monitor.signal,
      onStarted: () => store.markStarted(ctx.db, id),
      onUsage: usage => store.observe(ctx.db, { id, sequence: 1, usage }) });
    complete = true;
    return resultOf(ctx, { ...result, id });
  } catch (error) { failure = error; throw error; }
  finally {
    await monitor.close();
    const status = await store.finish(ctx.db, { id, complete });
    if (!failure && (status.haltedReason || status.expired)) throw fail('GQEL_CODEX_BUDGET_HALTED', status.haltedReason || 'collective_deadline');
  }
}

function callTimeout(ctx, scope) {
  const contract = ctx.mission.workerContract?.qualityElevation || ctx.mission.qualityElevation;
  return Math.max(1, Math.min(ctx.latencyMs, contract?.callTimeoutMs || ctx.latencyMs, scope.deadlineAt - Date.now()));
}

function monitorBudget(ctx, scope) {
  const controller = new AbortController();
  let pending;
  const timer = setInterval(() => {
    if (pending) return;
    pending = store.status(ctx.db, scope.id).then(status => {
      if (status.haltedReason || status.expired) controller.abort();
    }).catch(() => controller.abort()).finally(() => { pending = null; });
  }, 250);
  return { signal: AbortSignal.any([ctx.signal, controller.signal].filter(Boolean)),
    async close() { clearInterval(timer); await pending; } };
}

function resultOf(ctx, result) {
  if (typeof result.text !== 'string' || !result.text.trim()) throw fail('GQEL_ARTIFACT_INVALID', 'Codex returned no text candidate.');
  const value = { text: result.text, model: ctx.workerModel, servedModel: null, provider: 'codex',
    inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens,
    costUsd: null, costStatus: 'unknown', tokenUsageMeasured: true, finishReason: 'stop',
    routeAttemptId: result.id, usageReceipt: { apiVersion: 'genos.communication-usage/v1',
      source: 'codex-cli', responseId: result.id, inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens, cacheReadTokens: result.usage.cachedInputTokens } };
  const schema = invocation.responseFormat(ctx)?.schema;
  if (schema) validateSchema(value, schema);
  return value;
}

function validateSchema(result, schema) {
  const validate = new (require('ajv'))({ allErrors: true, strict: false }).compile(schema);
  try { result.structured = JSON.parse(result.text); }
  catch (_) { result.schemaViolation = { error: 'OUTPUT_SCHEMA_VIOLATION', violations: ['Invalid JSON.'] }; return; }
  if (!validate(result.structured)) result.schemaViolation = {
    error: 'OUTPUT_SCHEMA_VIOLATION', violations: validate.errors.map(error => `${error.instancePath} ${error.message}`) };
}

module.exports = { generate };
