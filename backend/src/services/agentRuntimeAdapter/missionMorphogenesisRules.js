'use strict';

const { isTopology } = require('../morphogenesis/morphogenesisOntology');

function reject(reason, details) {
  throw Object.assign(new Error(reason), { code: 'MORPHOGENESIS_TOPOLOGY_CONFLICT', ...details });
}

function canonical(value) {
  if (typeof value !== 'string') reject('Topology identifiers must be strings.');
  const topology = value.trim().toLowerCase().replace(/[- ]/g, '_');
  if (!isTopology(topology)) reject(`Unknown requested topology: ${value}`, { requested: value });
  return topology;
}

function compatible(values) {
  const supplied = values.filter(value => value != null && value !== '');
  const choices = [...new Set(supplied.map(canonical))];
  if (choices.length > 1) reject(`Conflicting topology requirements: ${choices.join(', ')}`, { choices });
  return choices[0] || null;
}

function explicitMode(mission) {
  return compatible([
    mission.topologyId, mission.topology_id, mission.topology, mission.topologyProfile?.baseTopology,
    (mission.trinityMode || mission.trinity_mode) === 'explicit' ? 'trinity' : null,
    (mission.aTeamMode || mission.a_team_mode) === 'explicit' ? 'a_team' : null
  ]);
}

function proposal(mission) {
  return mission.proposedTopology || mission.proposed_topology || mission.morphologyTopology
    || mission.morphology_topology || null;
}

function expressionFor(mission) {
  return mission.morphologyExpression || mission.morphology_expression || mission.morphology?.expression;
}

function contractTopology(mission, plan) {
  const contracts = [mission.topologyContract, plan.topologyContract].filter(Boolean);
  return compatible(contracts.flatMap(contract => [contract.mode, contract.topology]));
}

function declaredProposal(mission) {
  if (mission.userTopologyRequested === false) return null;
  const proposed = proposal(mission);
  if (proposed) return canonical(proposed);
  return isTopology(mission.morphology?.topology) ? mission.morphology.topology : null;
}

// Only external declarations constrain both planning passes. The seed also
// writes proposedTopology and morphologyTopology for implicit missions.
function requestedTopology(mission) {
  const expression = expressionFor(mission);
  const plan = mission.missionCapabilityPlan || mission.mission_capability_plan || {};
  const required = compatible([explicitMode(mission), expression?.topology, contractTopology(mission, plan)]);
  if (expression && expression.kind !== 'TOPOLOGY') {
    if (required) reject('A composite expression conflicts with a single topology.', { requested: required });
    return null;
  }
  if (required) return required;
  const scheduled = plan.topology || mission.morphologyPlan?.selectedTopology;
  return scheduled ? canonical(scheduled) : declaredProposal(mission);
}

function proposedTopology({ mission, plan }) {
  const requested = requestedTopology(mission);
  if (requested) return requested;
  if (plan.trinity?.activated) return 'trinity';
  if (plan.aTeam?.activated) return 'a_team';
  const inferred = proposal(mission) || mission.morphology?.topology;
  return isTopology(inferred) ? inferred : null;
}

function permitsDedicatedPlan(mission, topology) {
  const required = requestedTopology(mission);
  return required ? topology === required : !expressionFor(mission);
}

function bindRequest(mission) {
  const required = requestedTopology(mission);
  const expression = expressionFor(mission);
  if (required) mission.topologyId = required;
  if (expression) mission.morphologyExpression = expression;
  if (required || expression) mission.userTopologyRequested = true;
}

function assertSelection(mission, plan) {
  const required = requestedTopology(mission);
  if (!required) return;
  const nodes = plan.morphologyPatch.graph.nodes.filter(node => node.topology);
  if (plan.selectedTopology === required && nodes.length === 1 && nodes[0].topology === required) return;
  reject(`The plan does not implement the required topology '${required}'.`,
    { requested: required, selected: plan.selectedTopology, graph: nodes.map(node => node.topology) });
}

function assertDedicatedReady(mission, autonomy) {
  const required = requestedTopology(mission);
  if (!['a_team', 'trinity'].includes(required)) return;
  const dedicated = required === 'a_team' ? autonomy.aTeam : autonomy.trinity;
  if (dedicated?.activated && autonomy.dispatchWorkers?.length) return;
  const reason = dedicated?.reason || 'No dedicated workers are eligible.';
  throw Object.assign(new Error(`Required topology '${required}' is unavailable. ${reason}`),
    { code: 'MORPHOGENESIS_TOPOLOGY_INCOMPATIBLE', requested: required, reason });
}

module.exports = { requestedTopology, proposedTopology, permitsDedicatedPlan, bindRequest,
  assertSelection, assertDedicatedReady };
