'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

async function create() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-experimental-budget-'));
  const workspaceRoot = path.join(directory, 'mission');
  fs.mkdirSync(workspaceRoot);
  Object.assign(process.env, { GENOS_DB_PATH: path.join(directory, 'runtime.db'),
    GENOS_DISABLE_DOTENV: '1', GENOS_DB_BACKUP_SKIP: '1', GENOS_WORKSPACE_ROOT: workspaceRoot,
    GENOS_WORKSPACES_ROOT: directory, GENOS_ADMIN_PASSWORD: randomUUID(), GENOS_ADMIN_TOKEN: randomUUID() });
  const db = await require('../../src/db').getDatabase();
  const workspace = await require('../../src/services/localWorkspaceBootstrap').ensure(db, {
    workspaceRoot, name: 'Experimental budget tests', organizationId: 'org-local', projectId: 'project-local' });
  return { db, directory, workspace };
}

async function collective(fixture, budget) {
  const { db, workspace } = fixture;
  const parentId = 'experimental-parent-' + randomUUID();
  await require('../../bin/orchestratorMissionInitialization.cjs').initializeMission({ db,
    action: 'dispatch_worker', orchestratorId: parentId, task: 'Budget accounting fixture',
    request: { workspaceId: workspace.id, workspaceRoot: workspace.path } });
  const mission = await require('../../src/services/missionIdentityService').create(db, {
    objective: 'Budget accounting fixture', orchestratorAgentId: parentId });
  await require('../../src/services/missionIdentityService').attachOrchestrator(db, {
    missionId: mission.missionId, agentId: parentId });
  const scope = await require('../../src/services/missionModelBudgetScope').bindTeamScope({
    db, orchestratorAgentId: parentId, missionId: mission.missionId, teamRunId: randomUUID(), budget });
  return { ...fixture, parentId, missionId: mission.missionId, budget, scope };
}

async function child(group) {
  const id = 'experimental-child-' + randomUUID();
  await require('../../src/services/topologyWorkerPersistenceService').ensureTopologyWorker(group.db, {
    workerId: id, parentId: group.parentId, workspaceId: group.workspace.id,
    role: 'bounded_worker', workerKind: 'bounded_worker', mission: 'Budget fixture',
    workerTokenLimit: 10000, executionBudget: { ...group.budget, tokens: 10000 } });
  await require('../../src/services/missionIdentityService').attachAgent(group.db, {
    missionId: group.missionId, agentId: id, role: 'bounded_worker' });
  return id;
}

function mission(group, agentId) {
  return { agentId, orchestratorAgentId: group.parentId, missionId: group.missionId,
    executionMode: agentId === group.parentId ? 'orchestrator' : 'worker',
    prompt: 'Return an unresolved report. This is a deterministic CLI fixture, not a model.',
    workspaceRoot: group.workspace.path, toolLeaseJson: '[]',
    executionBudgetJson: JSON.stringify(group.budget), modelBudgetScopeJson: JSON.stringify(group.scope) };
}

async function close(fixture) {
  await require('../../src/db').closeDatabase();
  const target = fs.realpathSync(fixture.directory);
  const parent = fs.realpathSync(os.tmpdir());
  if (path.dirname(target) !== parent || !path.basename(target).startsWith('genos-experimental-budget-')) {
    throw new Error('Refusing to remove a directory outside this test fixture.');
  }
  fs.rmSync(target, { recursive: true, force: true });
}

module.exports = { create, collective, child, mission, close };
