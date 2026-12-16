'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');

async function setup() {
  Object.assign(process.env, { GENOS_GVX_LEDGER_HMAC_SECRET: randomUUID(),
    GENOS_EPISTEMIC_RECEIPT_SECRET: randomUUID(), GENOS_TOOL_MEMBRANE_HMAC_SECRET: randomUUID(),
    CODEX_EXECUTABLE: require.resolve('./helpers/parentPhaseMockCli.cjs') });
  const world = await fixture.create();
  const budget = { accountingMode: 'experimental_tokens_duration', tokens: 131072,
    costUsd: null, events: 300, latencyMs: 600000 };
  const group = await fixture.collective(world, budget);
  await require('../src/services/agentRuntimeAdapter/missionExecution').bootstrapMission({
    agentId: group.parentId, missionId: group.missionId, workspaceId: group.workspace.id,
    workspaceRoot: group.workspace.path, workspaceProvisioned: true, executor: 'codex', disableLocalModel: true,
    useMemoryContext: false, autonomousOrchestration: false, toolLease: [], executionBudget: budget,
    executionPolicy: { allowFileEdits: false, allowedCommands: [] }, prompt: 'Deterministic parent, no parent model.' });
  return { ...group, workerId: 'phase-steering-' + randomUUID(),
    catalog: require('../src/services/agents/workerTypeCatalog').build(), receipts: [] };
}

async function dispatch(group, revision) {
  const methodContract = { version: 1, methodId: 'prompt_defined', requiredCapabilities: [], evaluator: {
    domain: 'parent_worker_request', version: 1, revision, catalogHash: group.catalog.hash,
    maxParallel: 4, defaultTokens: 32768 } };
  const assignment = { workerKind: 'sub_orchestrator', methodContract };
  const allocation = { ...group.budget, tokens: 32768, latencyMs: 120000 };
  await require('../src/services/topologyWorkerPersistenceService').ensureTopologyWorker(group.db, {
    workerId: group.workerId, parentId: group.parentId, workspaceId: group.workspace.id,
    role: 'sub_orchestrator', ...assignment, workerAssignment: assignment, workerTokenLimit: 32768,
    executionBudget: allocation, mission: 'Verify the complete phase transport.' });
  await require('../src/services/missionIdentityService').attachAgent(group.db, {
    missionId: group.missionId, agentId: group.workerId, role: 'sub_orchestrator' });
  await require('../src/services/orchestratorDispatchService').dispatchWorkerMission({
    agentId: group.workerId, orchestratorAgentId: group.parentId, missionId: group.missionId,
    workspaceId: group.workspace.id, workspaceRoot: group.workspace.path, workspaceProvisioned: true,
    role: 'sub_orchestrator', ...assignment, workerAssignment: assignment, workerTokenLimit: 32768,
    modelBudgetScope: group.scope, executionBudget: allocation, executor: 'codex', disableLocalModel: true,
    localRuntime: false, useMemoryContext: false, toolLease: [], communicationRequired: false,
    executionPolicy: { allowFileEdits: false, allowedCommands: [] },
    prompt: revision ? 'PARENT_PHASE_FEEDBACK: previous attested proposal was read by parent.' : 'Return a parent proposal.' });
  await wait(group);
  return completed(group);
}

async function wait(group) {
  const polling = require('../bin/orchestratorCompletionPolling.cjs');
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const snapshot = await polling.poll(group.db, { agentId: group.workerId, startedAt: Date.now() }, 0);
    const claim = await group.db.get(`SELECT request_id FROM garage_queue WHERE worker_id=?
      AND status IN ('queued','claimed','running') LIMIT 1`, group.workerId);
    if (!snapshot.retry && !claim && polling.terminalReady(snapshot.agents, snapshot.trinityWorlds, group.workerId)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Native phase did not settle within the fixture deadline.');
}

async function completed(group) {
  const run = await group.db.get('SELECT id,status FROM strategy_execution_runs WHERE agent_id=? ORDER BY rowid DESC LIMIT 1', group.workerId);
  const failures = await group.db.all(`SELECT event_type,detail FROM telemetry_events WHERE agent_id=?
    AND event_type IN ('RUNTIME_EVENT_PROCESSING_FAILED','WORKER_TASK_FAILED','AGENT_FINALIZATION_ERROR')`, group.workerId);
  assert.equal(run.status, 'completed', JSON.stringify(failures));
  const request = { parentId: group.parentId, workerId: group.workerId, missionId: group.missionId, runId: run.id };
  const report = await require('../src/services/agents/parentWorkerPhase').read(group.db, request);
  assert.equal(report.workerArtifact.provenance.methodContract.evaluator.defaultTokens, 32768);
  const receipt = await require('../src/services/biologicalWorkerStore').receipt(group.db, run.id);
  assert.equal(receipt.result.verified, true);
  assert.equal(receipt.oracleExecution.costs.processes, 2);
  group.receipts.push(receipt);
  return request;
}

async function main() {
  const group = await setup();
  try {
    const first = await dispatch(group, 0);
    await require('../src/services/agents/parentWorkerPhase').release(group.db, first);
    await dispatch(group, 1);
    const budget = await require('../src/services/experimentalBudgetStore').status(group.db, group.scope.id);
    assert.equal(budget.observedTokens, 260);
    assert.equal(budget.uncertainSessions, 0);
    assert.equal(group.receipts.length, 2);
    if (process.env.GENOS_PHASE_CHAIN_EVIDENCE) fs.writeFileSync(path.resolve(process.env.GENOS_PHASE_CHAIN_EVIDENCE),
      JSON.stringify({ passed: true, realModelStarted: false, receipts: group.receipts, budget }, null, 2));
    console.log('Full phase chain: two CLI fixture sessions, protobuf, telemetry, native proof, parent read, idle and redispatch passed.');
  } finally {
    await require('../src/services/agentRuntimeAdapter').stopMission(group.parentId);
    await require('../src/services/runtimeMissionTasks').drain();
    await require('../src/services/garageRuntimeService').stop(group.db);
    await require('./helpers/flushTelemetrySideEffects').flushTelemetrySideEffects();
    await fixture.close(group);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
