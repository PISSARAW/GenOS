'use strict';

const contract = require('./experimentalBudgetContract');
const store = require('./experimentalBudgetStore');
const authority = require('./experimentalBudgetAuthority');

async function bindTeamScope(input) {
  contract.validateBudget(input.budget);
  const parentId = input.orchestratorAgentId;
  const missionId = input.missionId;
  const workspace = await authority.assertParent(input.db, { parentId, missionId });
  return store.bind(input.db, { id: `experimental:mission:${missionId}`, parentId, missionId,
    workspaceId: workspace.id, organizationId: workspace.organization_id,
    projectId: workspace.project_id, budget: input.budget });
}

async function bindParent(ctx) {
  const existing = ctx.normalizedMission.modelBudgetScope;
  if (contract.enabled(existing)) {
    await authority.authorize(ctx.db, { mission: ctx.normalizedMission,
      scope: existing, budget: ctx.normalizedExecutionBudget });
    return;
  }
  const scope = await bindTeamScope({ db: ctx.db, orchestratorAgentId: ctx.agentId,
    missionId: ctx.normalizedMission.missionId, budget: ctx.normalizedExecutionBudget });
  ctx.normalizedMission.modelBudgetScope = scope;
}

async function findScope(db, missionId) {
  const present = await db.get(`SELECT name FROM sqlite_master
    WHERE type='table' AND name='experimental_model_budget_scopes'`);
  if (!present) return null;
  const row = await db.get('SELECT * FROM experimental_model_budget_scopes WHERE mission_id=?', missionId);
  return row ? store.scopeOf(row) : null;
}

function inheritedBudget(mission, scope) {
  const budget = mission.executionBudget || {};
  if (budget.costUsd != null) contract.fail('A USD ceiling cannot be mixed into an experimental collective.');
  if (budget.accountingMode && !contract.enabled(budget)) contract.fail('Experimental accounting mode cannot be changed by a child.');
  return { ...budget, accountingMode: contract.MODE, costUsd: null,
    tokens: budget.tokens ?? scope.tokens,
    latencyMs: Math.max(1, Math.min(budget.latencyMs || scope.deadlineAt - Date.now(), scope.deadlineAt - Date.now())) };
}

async function inherit(ctx) {
  const mission = ctx.normalizedMission;
  const persisted = mission.missionId ? await findScope(ctx.db, mission.missionId) : null;
  const requested = mission.modelBudgetScope;
  if (!persisted) {
    if (contract.enabled(requested)) contract.fail('Experimental scope has no persisted mission binding.');
    return;
  }
  if (requested && requested.id !== persisted.id) contract.fail('Experimental collective scope cannot be replaced.');
  mission.modelBudgetScope = persisted;
  mission.executionBudget = inheritedBudget(mission, persisted);
}

module.exports = { ...contract, bindParent, bindTeamScope, inherit, findScope };
