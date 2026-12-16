'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const route = require('../src/services/qualityElevation/qualityCodexRoute');
const final = require('../src/services/qualityElevation/qualityFinalExecution');
const processDriver = require('../src/services/qualityElevation/qualityCodexProcess');
const invocation = require('../src/services/qualityElevation/qualityCodexInvocation');
const session = require('../src/services/qualityElevation/qualityCodexSession');
const store = require('../src/services/experimentalBudgetStore');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const MODE = require('../src/services/experimentalBudgetContract').MODE;

function mission() {
  return { executor: 'codex', qualityElevation: { domain: 'generic', profile: 'prose' },
    executionBudget: { accountingMode: MODE, tokens: 1000, latencyMs: 2000, costUsd: null },
    qualityRuntime: { generatorModel: 'codex://default', reviewers: [{ id: 'reader', model: 'codex://default' }] } };
}

function configuration() {
  const value = mission();
  assert.equal(route.supported(value), true);
  assert.equal(route.supported({ ...value, executor: 'local' }), false);
  assert.equal(route.supported({ ...value, qualityRuntime: {} }), false);
  assert.equal(route.supported({ ...value, qualityRuntime: { ...value.qualityRuntime,
    reviewers: [{ model: 'ollama://other' }] } }), false);
  assert.equal(route.supported({ ...value, executionBudget: { costUsd: 1 } }), false);
  assert.equal(route.supported({ ...value, qualityElevation: { profile: 'code' } }), false);
  const cost = { costUsd: 0 };
  require('../src/services/qualityElevation/qualityUsage').addCost(cost, null);
  require('../src/services/qualityElevation/qualityUsage').addCost(cost, 1);
  assert.equal(cost.costUsd, null);
  const ctx = { normalizedMission: value, dispatchedAgent: { execution_mode: 'orchestrator' },
    executable: require('../src/services/agentRuntimeExecutable').configuredExecutable(value) };
  final.prepareNativeFinal(ctx);
  assert.equal(value.workerKind, 'synthesis_worker');
  assert.equal(final.earlyWorker({ ...ctx, dispatchedAgent: { execution_mode: 'worker' } }), true);
  const policy = require('../bin/codex-worker-tool-policy.cjs');
  for (const tool_name of ['exec_command', 'apply_patch', 'spawn_agent', 'web_search', 'read_file']) {
    assert.throws(() => policy.authorizeNative({ inferenceOnly: true }, { tool_name }), /no tool authority/);
  }
}

function childCommand(mode) {
  return { command: process.execPath, args: [path.join(__dirname, 'helpers/codexQualityCliFixture.cjs'), mode],
    workspace: __dirname, env: process.env, prompt: 'Deterministic transport fixture, no real model.' };
}

async function transport() {
  const input = { ...childCommand('ok'), timeoutMs: 2000, limit: 1000,
    onStarted: async () => {}, onUsage: async () => {} };
  const result = await processDriver.run(input);
  assert.equal(result.usage.tokens, 120);
  assert.equal(JSON.parse(result.text).answer, 'verified');
  assert.equal((await processDriver.run({ ...input, ...childCommand('warning') })).usage.tokens, 120);
  await assert.rejects(processDriver.run({ ...input, ...childCommand('missing_usage') }), { code: 'GQEL_COMPLETION_UNVERIFIED' });
  await assert.rejects(processDriver.run({ ...input, ...childCommand('overrun') }), { code: 'GQEL_TOKEN_BUDGET' });
  await assert.rejects(processDriver.run({ ...input, maxOutputTokens: 10 }), { code: 'GQEL_TOKEN_BUDGET' });
  await assert.rejects(processDriver.run({ ...input, ...childCommand('tool') }), { code: 'GQEL_CODEX_TOOL_FORBIDDEN' });
  await assert.rejects(processDriver.run({ ...input, ...childCommand('timeout'), timeoutMs: 100 }), { code: 'GQEL_TIME_BUDGET' });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(processDriver.run({ ...input, signal: controller.signal }), { code: 'GQEL_CANCELLED' });
}

async function accounting() {
  const original = { create: invocation.create, cleanup: invocation.cleanup };
  const local = await fixture.create();
  try {
    const group = await fixture.collective(local, { ...mission().executionBudget, tokens: 10000 });
    const agentId = await fixture.child(group);
    const ctx = { db: group.db, mission: { ...mission(), agentId, orchestratorAgentId: group.parentId,
      missionId: group.missionId, workspaceRoot: group.workspace.path, modelBudgetScope: group.scope },
      workerModel: 'codex://default', latencyMs: 2000,
      responseFormatOverride: { schema: { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'] } } };
    invocation.create = async () => childCommand('ok'); invocation.cleanup = () => {};
    const result = await session.generate(ctx);
    assert.equal(result.costUsd, null); assert.equal(result.tokenUsageMeasured, true);
    assert.equal(result.provider, 'codex'); assert.equal(result.finishReason, 'stop');
    let status = await store.status(group.db, group.scope.id);
    assert.equal(status.observedTokens, 120); assert.equal(status.chargedTokens, 120);
    invocation.create = async () => ({ ...childCommand('ok'), command: path.join(local.directory, 'missing-codex') });
    await assert.rejects(session.generate(ctx), { code: 'ENOENT' });
    status = await store.status(group.db, group.scope.id);
    assert.equal(status.chargedTokens, 120); assert.equal(status.haltedReason, null);
    invocation.create = async () => childCommand('schema');
    assert.ok((await session.generate(ctx)).schemaViolation);
    status = await store.status(group.db, group.scope.id);
    assert.equal(status.observedTokens, 240); assert.equal(status.haltedReason, null);
    await assert.rejects(session.generate({ ...ctx, mission: { ...ctx.mission, missionId: 'foreign' } }));
    invocation.create = async () => childCommand('missing_usage');
    await assert.rejects(session.generate(ctx));
    status = await store.status(group.db, group.scope.id);
    assert.equal(status.haltedReason, 'usage_uncertain'); assert.equal(status.uncertainSessions, 1);
    await deadlineAndCollectiveStop(local, ctx);
  } finally { Object.assign(invocation, original); await fixture.close(local); }
}

async function deadlineAndCollectiveStop(local, template) {
  const group = await fixture.collective(local, { ...mission().executionBudget, tokens: 10000 });
  const agentId = await fixture.child(group);
  const ctx = { ...template, mission: { ...mission(), agentId, orchestratorAgentId: group.parentId,
    missionId: group.missionId, workspaceRoot: group.workspace.path, modelBudgetScope: group.scope } };
  ctx.mission.qualityElevation.callTimeoutMs = 100;
  invocation.create = async () => childCommand('timeout');
  await assert.rejects(session.generate(ctx), { code: 'GQEL_TIME_BUDGET' });
  const another = await fixture.collective(local, { ...mission().executionBudget, tokens: 10000 });
  const child = await fixture.child(another);
  ctx.mission = { ...ctx.mission, agentId: child, orchestratorAgentId: another.parentId,
    missionId: another.missionId, modelBudgetScope: another.scope, qualityElevation: { ...ctx.mission.qualityElevation, callTimeoutMs: 2000 } };
  const halt = new Promise((resolve, reject) => setTimeout(() => local.db.run(
    'UPDATE experimental_model_budget_scopes SET halted_reason=? WHERE id=?', 'operator_stop', another.scope.id).then(resolve, reject), 300));
  await assert.rejects(session.generate(ctx), { code: 'GQEL_CANCELLED' });
  await halt;
  assert.equal((await store.status(local.db, another.scope.id)).haltedReason, 'operator_stop');
}

async function main() {
  configuration(); await transport(); await accounting();
  console.log('PASS Codex GQEL: native routing, deny-all policy, real child transport, measured SQLite accounting, schema rejection, deadlines and uncertain usage. Model output is a deterministic fixture.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
