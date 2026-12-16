'use strict';

async function attach(setup) {
  const { request, context, team, db } = setup;
  const budget = request.execution_budget || request.executionBudget;
  if (!require('../experimentalBudgetContract').enabled(budget)) return;
  const key = request.idempotencyKey || request.requestId || context.requestId || context.orchestratorId;
  const teamRunId = require('./aTeamRuntime').stableId('ateam', context.orchestratorId + ':' + key);
  const scope = await require('../missionModelBudgetScope').bindTeamScope({
    db, teamRunId, orchestratorAgentId: context.orchestratorId, missionId: context.missionId, budget
  });
  team.members = team.members.map(member => ({ ...member, modelBudgetScope: scope }));
}

module.exports = { attach };
