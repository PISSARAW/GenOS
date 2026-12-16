'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const MODE = 'experimental_tokens_duration';

function budget(tokens = 100000) {
  return { accountingMode: MODE, tokens, latencyMs: 300000, events: 200, costUsd: null };
}

async function create(directory) {
  if (!path.isAbsolute(directory)) throw new Error('Absolute evidence directory required.');
  fs.mkdirSync(directory, { recursive: true });
  const workspaceRoot = path.join(directory, 'workspace');
  fs.mkdirSync(workspaceRoot, { recursive: true });
  Object.assign(process.env, { NODE_ENV: 'test', GENOS_DISABLE_DOTENV: '1', GENOS_DB_BACKUP_SKIP: '1',
    GENOS_DB_PATH: path.join(directory, 'runtime.db'), GENOS_WORKSPACE_ROOT: workspaceRoot,
    GENOS_WORKSPACES_ROOT: directory, GENOS_ADMIN_PASSWORD: randomUUID(), GENOS_ADMIN_TOKEN: randomUUID() });
  const db = await require('../../src/db').getDatabase();
  const workspace = await require('../../src/services/localWorkspaceBootstrap').ensure(db, {
    workspaceRoot, name: 'Real Codex contract qualification', organizationId: 'org-local', projectId: 'project-local' });
  return { db, workspace, directory };
}

async function collective(world, ceiling = budget()) {
  const parentId = 'codex-qualification-parent-' + randomUUID();
  await require('../../bin/orchestratorMissionInitialization.cjs').initializeMission({ db: world.db,
    action: 'dispatch_worker', orchestratorId: parentId, task: 'Authorized isolated Codex contract qualification',
    request: { workspaceId: world.workspace.id, workspaceRoot: world.workspace.path } });
  const identity = require('../../src/services/missionIdentityService');
  const mission = await identity.create(world.db, { objective: 'Qualify real Codex contracts in a disposable local graph',
    orchestratorAgentId: parentId });
  await identity.attachOrchestrator(world.db, { missionId: mission.missionId, agentId: parentId });
  const scope = await require('../../src/services/missionModelBudgetScope').bindTeamScope({ db: world.db,
    orchestratorAgentId: parentId, missionId: mission.missionId, teamRunId: randomUUID(), budget: ceiling });
  return { ...world, parentId, missionId: mission.missionId, ceiling, scope };
}

async function worker(group, spec) {
  const id = 'codex-qualification-worker-' + randomUUID();
  await require('../../src/services/topologyWorkerPersistenceService').ensureTopologyWorker(group.db, {
    workerId: id, parentId: group.parentId, workspaceId: group.workspace.id,
    role: spec.kind, workerKind: spec.kind, mission: spec.task,
    nicheDomain: spec.nicheDomain, hostContractId: spec.hostContractId,
    hostCapabilities: spec.hostCapabilities, methodContract: spec.methodContract,
    workerAssignment: spec.workerAssignment,
    workerTokenLimit: spec.tokens || 40000, executionBudget: budget(spec.tokens || 40000),
    communicationRequired: true });
  await require('../../src/services/missionIdentityService').attachAgent(group.db, {
    missionId: group.missionId, agentId: id, role: spec.kind });
  const row = await group.db.get('SELECT metadata_json FROM agents WHERE id=?', id);
  const metadata = JSON.parse(row.metadata_json);
  Object.assign(metadata.workerContract.limits, spec.limits || {});
  await group.db.run('UPDATE agents SET metadata_json=? WHERE id=?', JSON.stringify(metadata), id);
  return { id, contract: metadata.workerContract };
}

function mission(group, member, spec) {
  const tokens = spec.tokens || 40000;
  const scoped = spec.scoped !== false;
  return { agentId: member.id, orchestratorAgentId: group.parentId, missionId: group.missionId,
    workspaceId: group.workspace.id, workspaceRoot: group.workspace.path, autonomousOrchestration: false,
    executionMode: member.id === group.parentId ? 'orchestrator' : 'worker', workerKind: spec.kind,
    ...(member.contract ? { workerContractJson: JSON.stringify(member.contract) } : {}),
    prompt: spec.task, memoryContext: { status: 'disabled', text: '' },
    toolLeaseJson: JSON.stringify(spec.lease || []), autonomyPlanJson: '{}', strategyContractJson: '{}',
    executionPolicyJson: JSON.stringify({ allowFileEdits: false, allowedCommands: [], nonInteractive: true }),
    executionBudgetJson: JSON.stringify({ ...(scoped ? budget(tokens) : { tokens, events: 200 }),
      latencyMs: spec.latencyMs || 120000 }),
    ...(scoped ? { modelBudgetScopeJson: JSON.stringify(group.scope) } : {}),
    codexModel: process.env.GENOS_LIVE_CODEX_MODEL || 'gpt-6-astra', codexReasoningEffort: 'low' };
}

async function status(group) {
  return require('../../src/services/experimentalBudgetStore').status(group.db, group.scope.id);
}

async function close() {
  const telemetry = require('../../src/services/telemetryObserver');
  await telemetry.flush();
  await require('../../src/db').closeDatabase();
}

module.exports = { budget, create, collective, worker, mission, status, close };
