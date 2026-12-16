'use strict';

const contract = require('./experimentalBudgetContract');
const store = require('./experimentalBudgetStore');

function assertScopeMatches(row, scope) {
  const persisted = store.scopeOf(row);
  for (const key of Object.keys(persisted)) {
    if (persisted[key] !== scope[key]) contract.fail(`Experimental scope differs from authority: ${key}.`);
  }
}

async function assertMission(db, input) {
  const { row, agentId } = input;
  const mission = await db.get(`SELECT status,orchestrator_agent_id FROM missions WHERE mission_id=?`, row.mission_id);
  if (mission?.status !== 'active' || mission.orchestrator_agent_id !== row.parent_id) {
    contract.fail('Experimental collective does not belong to an active parent mission.');
  }
  const member = await db.get('SELECT agent_id FROM mission_agents WHERE mission_id=? AND agent_id=?', row.mission_id, agentId);
  if (!member) contract.fail('Experimental session agent is outside its mission.');
}

async function assertOwner(db, input) {
  const { row, agent } = input;
  if (agent.id === row.parent_id || agent.parent_agent_id === row.parent_id) return;
  const bounded = await require('./agents/boundedDelegationAuthority').parentForChild(db, {
    parentId: agent.parent_agent_id, childId: agent.id });
  if (bounded.root.id !== row.parent_id || bounded.missionId !== row.mission_id) {
    contract.fail('Experimental delegation belongs to another collective.');
  }
}

async function authorize(db, input) {
  const { mission, scope, budget } = input;
  contract.validateScope(scope);
  contract.validateBudget(budget);
  const row = await store.rowFor(db, scope.id);
  assertScopeMatches(row, scope);
  if (mission.missionId !== row.mission_id) contract.fail('Experimental mission identity mismatch.');
  if (budget.tokens > row.tokens) contract.fail('Session allocation exceeds collective tokens.');
  const authorized = await require('./agentAuthorityService').authorizeMission(db, {
    agentId: mission.agentId, orchestratorAgentId: mission.orchestratorAgentId });
  const agent = await db.get(`SELECT id,parent_agent_id FROM agents WHERE id=?`, authorized.id);
  await assertOwner(db, { row, agent });
  await assertMission(db, { row, agentId: agent.id });
  return row;
}

async function assertParent(db, input) {
  const parent = await require('./agentAuthorityService').requireOrchestrator(db, input.parentId);
  const workspace = await db.get('SELECT * FROM workspaces WHERE id=?', parent.workspace_id);
  if (!workspace?.organization_id || !workspace.project_id) contract.fail('Experimental parent needs a tenant workspace.');
  await assertMission(db, { row: { mission_id: input.missionId, parent_id: parent.id }, agentId: parent.id });
  return workspace;
}

module.exports = { authorize, assertParent };
