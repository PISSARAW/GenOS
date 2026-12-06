'use strict';

function invalid() {
  return Object.assign(new Error('Inherited model budget is not an active native authority for this mission.'),
    { code: 'DIRECT_WORKER_BUDGET_REQUIRED' });
}

function assertNativeScope(native, context, mission) {
  const scope = mission.modelBudgetScope;
  if (!native || native.mission.id !== context.missionId
    || native.budget.tokens !== scope.tokens || native.budget.costUsd !== scope.costUsd) throw invalid();
  const budget = mission.executionBudget;
  if (budget.tokens > scope.tokens || budget.costUsd > scope.costUsd) throw invalid();
}

async function validate({ db, context, parent, mission }) {
  const scope = mission.modelBudgetScope;
  await require('../src/services/missionModelBudgetScope').routeBudget({ ...mission,
    orchestratorAgentId: parent.id, missionId: context.missionId }, db);
  const row = await db.get(`SELECT r.id, r.agent_id, r.status FROM strategy_execution_runs r
    JOIN mission_model_budget_scopes s ON s.parent_run_id = r.id WHERE s.scope_id = ?`, scope.id);
  if (!row || row.agent_id !== parent.id || !['planned', 'running'].includes(row.status)) throw invalid();
  const provenance = require('../src/services/gvxMissionProvenance');
  const tenant = await provenance.requireAgentScope(db, parent.id);
  const native = await provenance.readRun(db, { runId: row.id, scope: tenant });
  assertNativeScope(native, context, mission);
  const membership = await require('../src/services/missionIdentityService').get(db, context.missionId);
  if (membership?.status !== 'active' || membership.orchestratorAgentId !== parent.id) throw invalid();
  return scope;
}

module.exports = { validate };
