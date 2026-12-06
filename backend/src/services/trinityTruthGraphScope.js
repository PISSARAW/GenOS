'use strict';

function refused() {
  return Object.assign(new Error('Trinity truth graph requires its persisted parent mission and run binding.'),
    { code: 'MISSION_TRUTH_GRAPH_UNAVAILABLE' });
}

function parentRunId(context, comparisonId) {
  const prefix = `trinity_${context.agentId}_`;
  if (!comparisonId.startsWith(prefix)) throw refused();
  const runId = comparisonId.slice(prefix.length);
  if (!runId || context.executionRun?.id && context.executionRun.id !== runId) throw refused();
  return runId;
}

async function experimentMatches(context, comparisonId) {
  const row = await context.db.get(`SELECT design_json FROM trinity_experiments
    WHERE id=? AND mission_id=?`, comparisonId, comparisonId);
  let design;
  try { design = JSON.parse(row?.design_json); } catch { throw refused(); }
  if (design?.orchestratorId !== context.agentId) throw refused();
}

async function assertOwners(context, input) {
  const rows = await context.db.all(`SELECT mission_id,orchestrator_agent_id FROM missions
    WHERE mission_id IN (?,?)`, input.parentId, input.comparisonId);
  if (rows.length !== 2 || rows.some(row => row.orchestrator_agent_id !== context.agentId)) throw refused();
}

async function resolve(context, canonicalId) {
  const trinity = context.autonomyPlan?.trinity;
  if (!trinity?.activated || !trinity.missionId || trinity.missionId === canonicalId) return canonicalId;
  const comparisonId = trinity.missionId;
  if (typeof comparisonId !== 'string' || trinity.experimentId !== comparisonId) throw refused();
  const runId = parentRunId(context, comparisonId);
  await experimentMatches(context, comparisonId);
  const provenance = require('./gvxMissionProvenance');
  const scope = await provenance.requireAgentScope(context.db, context.agentId);
  const run = await provenance.readRun(context.db, { runId, scope });
  if (!run || run.mission.id !== canonicalId) throw refused();
  await assertOwners(context, { parentId: canonicalId, comparisonId });
  return comparisonId;
}

module.exports = { resolve };
