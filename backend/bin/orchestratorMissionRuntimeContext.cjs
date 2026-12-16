'use strict';

const { requestedTopology } = require('../src/services/agentRuntimeAdapter/missionMorphogenesisRules');

function hasUserTopologyRequest(request) {
  const topologyFields = ['topologyId', 'topology_id', 'proposedTopology', 'proposed_topology',
    'morphologyTopology', 'morphology_topology', 'trinityMode', 'trinity_mode',
    'trinityVariantId', 'trinity_variant_id', 'trinityVariant', 'variant_id'];
  return topologyFields.some((field) => request[field] !== undefined && request[field] !== null && request[field] !== '')
    || Boolean(require('./orchestratorMissionHelpersRules.cjs').hasUserTopologyRequest({ request }));
}

const pickFirst = (obj, keys) => keys.map((k) => obj[k]).find((v) => v !== undefined);

function missionRuntimeContext(request = {}) {
  const topologyId = requestedTopology(request);
  const normalized = { ...request, topologyId: topologyId || undefined,
    missionCapabilityPlan: pickFirst(request, ['missionCapabilityPlan', 'mission_capability_plan']),
    worker_assignments: pickFirst(request, ['worker_assignments', 'workerAssignments']),
    successCriteria: pickFirst(request, ['successCriteria', 'success_criteria', 'acceptanceCriteria', 'acceptance_criteria']),
    workerBarrierTimeoutMs: pickFirst(request, ['workerBarrierTimeoutMs', 'worker_barrier_timeout_ms']),
    communicationRequired: pickFirst(request, ['communicationRequired', 'communication_required']),
    coordinationPolicy: pickFirst(request, ['coordinationPolicy', 'coordination_policy']),
    workerTokenLimit: pickFirst(request, ['workerTokenLimit', 'worker_token_limit']),
    morphologyExpression: pickFirst(request, ['morphologyExpression', 'morphology_expression']) || request.morphology?.expression,
    morphogenesisPolicy: pickFirst(request, ['morphogenesisPolicy', 'morphogenesis_policy']),
    userTopologyRequested: Boolean(topologyId) || hasUserTopologyRequest(request) };
  const fields = ['topologyId', 'organization', 'capabilities', 'capabilityRequirements', 'capabilityContract',
    'topologyContract', 'capabilityCatalog', 'conceptResolution', 'conceptLeaseCandidates',
    'strategyConcept', 'compatibleConcepts', 'developmentalContext', 'worker_assignments', 'native_objectives',
    'morphologyPlan', 'morphologyExpression', 'morphogenesisPolicy', 'missionCapabilityPlan',
    'problemProfile', 'sensoryContext', 'requiresEvidenceBeforePromotion', 'successCriteria', 'hypotheses',
    'workerBarrierTimeoutMs', 'communicationRequired', 'coordinationPolicy', 'workerTokenLimit', 'localCodeWorker', 'requiredPatchPaths',
    'requiredPatchMarkers', 'requiredPatchMinimumBytes', 'boundaryTestContract',
    'requiredTools', 'toolLease', 'userTopologyRequested', 'qualityElevation', 'qualityRuntime', 'qualityRepair',
    'worker_roster', 'workerRoster', 'worker_count', 'workerCount', 'worker_task_count', 'workerTaskCount',
    'worker_type_policy', 'workerTypePolicy', 'worker_types', 'workerTypes',
    'localModel', 'localContextTokens', 'localRoutingPolicy', 'useMemoryContext'];
  return Object.fromEntries(fields.filter((field) => normalized[field] !== undefined)
    .map((field) => [field, normalized[field]]));
}

module.exports = missionRuntimeContext;
