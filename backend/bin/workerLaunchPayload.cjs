'use strict';

const path = require('node:path');

function enrichMission(context, mission, role) {
  if (context.request?.mode === 'metapopulation') return migrationInstructions(mission);
  if (!context.nceEnrichments) return mission;
  const topologyNCE = require('../src/services/topologyNCEService');
  const enrichments = context.nceEnrichments;
  return topologyNCE.enrichWorkerPromptSync(mission, {
    topology: enrichments.topology || 'worker',
    role,
    domain: enrichments.domain || context.request?.domain,
    keywords: enrichments.keywords || context.request?.keywords || [],
    curiosity: enrichments.curiosity,
    representations: enrichments.representations,
    exaptations: enrichments.exaptations,
    culturalTraits: enrichments.culturalTraits,
    explorationDomains: enrichments.explorationDomains,
  });
}

function migrationInstructions(mission) {
  const review = String(mission).includes('TRANSFERABLE IDEAS ONLY');
  const contract = review
    ? 'Include top-level submission and migrationDecisions in your evidence JSON. For every supplied idea, report ideaId, decision, reason, localValidation, fitnessBefore, fitnessAfter, fitnessDirection and evidenceRefs. Do not mark an idea accepted unless the deterministic local evaluator independently reproduces a fitness improvement.'
    : 'Include top-level submission and transferableIdeas in your evidence JSON as bounded technique/counterexample objects {ideaId, technique, rationale, evidenceRefs}. Never include a complete solution, answer, schedule, or code as a transferable idea. Set migrationDecisions to an empty array.';
  return `${mission}\n\nMETAPOPULATION MIGRATION CONTRACT: ${contract}`;
}

function topologyInstructions(mission, session, mode) {
  if (mode !== 'syncytium' || !session?.sessionId) return mission;
  const contribution = session.variantPolicy?.runtimeMode === 'specialized'
    ? 'Contribute through genos_topology_session operation "variant", using one of the permitted variant_action values listed in your assignment and variant_input containing its bounded arguments. Generic apply/branch/promote operations are disabled. Cite the returned operation receipt.'
    : 'Before reporting success, call genos_topology_session operation "schema", then operation "apply" with session_id and an op SharedOperation that records your supported contribution under the declared schema. Use a unique opId and your worker identity as actorId. Cite the returned operation receipt.';
  return `${mission}\n\nSYNCYTIUM RE-GROUNDING: session_id=${session.sessionId}, initial_revision=${session.revision}. Before committing shared work and before each major decision, call genos_topology_session with operation "events", session_id, and after_revision equal to your last acknowledged revision. Incorporate every newer event into your reasoning, then continue from the highest revision received. Record the revision used in your result. ${contribution}\n\nSEMANTIC CROSS-VALIDATION: a successful evidence report MUST include at least one top-level semanticClaims entry. Each claim must be {"subject":"stable concept", "predicate":"property", "value":string|number|boolean, "evidence":["source or observation"]}. Use canonical units, enumerations and terminology already present in the shared state so equivalent values compare identically. State only claims you can support. If you cannot support any claim, report that the assignment cannot be completed successfully instead of returning an empty successful result.`;
}

function isolatedBaselineInstructions(mission, context) {
  if (context.request?.mode !== 'isolated_baseline') return mission;
  return `${mission}\n\nISOLATED BASELINE: solve this assignment independently. Do not read or write shared topology state. Return evidence and top-level semanticClaims in your evidence report. Each claim must be {"subject":"stable concept", "predicate":"property", "value":string|number|boolean, "evidence":["source or observation"]}. State only supported claims; use an empty array when none apply.`;
}

function isolatedBaselineLease(context, lease) {
  if (context.request?.mode !== 'isolated_baseline' && context.request?.mode !== 'trinity') return lease || [];
  const sharedTools = new Set(['genos_worker_publish', 'genos_worker_inbox', 'genos_topology_session', 'genos_change_organization']);
  return (Array.isArray(lease) ? lease : []).filter((tool) => !sharedTools.has(String(tool).toLowerCase()));
}

function selectedCoordinationPolicy(context) {
  const policy = context.request?.coordinationPolicy || {};
  if (context.request?.mode !== 'trinity' && context.request?.mode !== 'isolated_baseline') return policy;
  return { ...policy, isolated: true, communicationCadence: 'isolated' };
}

function selectedExecutor(context) {
  return context.request?.executor || process.env.GENOS_AGENT_EXECUTOR || (context.request?.localModel ? 'local' : undefined);
}

function selectedModel(member, request) {
  return member.localModel || request?.localModel;
}

function localRuntimeFlag(member, request) {
  return member.engine === 'local' || Boolean(member.localModel || request?.localModel)
    || request?.localRuntime === true || request?.executor === 'local'
    ? { localRuntime: true } : {};
}

function selectedBudget(member, request) {
  const parent = request?.execution_budget || request?.executionBudget;
  if (!parent && !member.executionBudget && member.executionBudgetTokens === undefined) return undefined;
  const budget = { ...parent, ...member.executionBudget };
  if (member.executionBudgetTokens !== undefined) budget.tokens = member.executionBudgetTokens;
  for (const key of ['tokens', 'costUsd', 'latencyMs', 'events', 'cpuMs']) {
    validateBudgetEntry(key, budget, parent);
  }
  return budget;
}

function validateBudgetEntry(key, budget, parent) {
  if (key === 'costUsd' && require('../src/services/experimentalBudgetContract').enabled(budget)) {
    if (budget.costUsd !== null) throw new Error('Experimental worker USD cost must be unknown.');
    return;
  }
  return validateMonetaryBudgetEntry(key, budget, parent);
}

function validateMonetaryBudgetEntry(key, budget, parent) {
  if (budget[key] === undefined) return;
  const value = budget[key];
  const integer = ['tokens', 'latencyMs', 'events', 'cpuMs'].includes(key);
  const invalid = !Number.isFinite(value) || value < 0 || integer && !Number.isSafeInteger(value);
  if (invalid || parent?.[key] !== undefined && value > parent[key]) {
    throw Object.assign(new Error(`Worker budget '${key}' is invalid or exceeds its parent.`),
      { code: 'WORKER_BUDGET_INVALID' });
  }
}

function selectedRoutingPolicy(member, localModel, request) {
  if (member.localRoutingPolicy) return member.localRoutingPolicy;
  if (request?.localRoutingPolicy) return { ...request.localRoutingPolicy,
    primary: localModel || request.localRoutingPolicy.primary };
  return localModel ? {
    primary: localModel, fallbacks: [], parallelReview: [], mode: 'fallback', preferLocal: true
  } : undefined;
}

function selectedWorkspaceRoot(context, member, parent) {
  const candidate = member.workspaceRoot || context.request?.workspaceRoot
    || context.request?.workspace_root || parent?.workspace_root
    || process.env.GENOS_WORKSPACE_ROOT;
  return candidate ? path.resolve(candidate) : candidate;
}

function selectedHandoffContext(member, context) {
  if (Array.isArray(member.handoffContext)) return member.handoffContext;
  if (Array.isArray(context.request?.handoffContext)) return context.request.handoffContext;
  return [];
}

function selectedDependencies(member, context) {
  if (Array.isArray(member.dependsOn)) return member.dependsOn;
  if (Array.isArray(member.depends_on)) return member.depends_on;
  return context.request?.depends_on || [];
}

function selectedMissionCriteria(member, context) {
  if (Array.isArray(member.missionCriteria)) return member.missionCriteria;
  const request = context.request;
  return request?.missionCriteria || request?.success_criteria || request?.successCriteria || [];
}

function selectedPipelineStage(member, context) {
  return member.pipelineStage ?? context.request?.pipeline_stage ?? 0;
}

function selectedCodeWorker(member, request = {}) {
  return [member.localCodeWorker, request.localCodeWorker, request.executionPolicy?.localCodeWorker].includes(true);
}

function selectedWorkerPolicy(request = {}) {
  const fields = require('../src/services/missionProtocols/launchPolicy').workspaceProtocolFields(request);
  return { ...fields, executionPolicy: { ...fields.executionPolicy,
    ...require('../src/services/workerInferenceLimits').policyFields(request) } };
}

function selectedModelBudgetScope(member, context) {
  return member.modelBudgetScope || context.trinityModelBudgetScope || undefined;
}

function workerLaunchPayload(args) {
  const { context, member, workerId, parent, capabilities, capabilityManifest, toolLease } = args;
  const workerKind = require('../src/services/agents/workerKindService').resolveWorkerKind(member.workerKind, member.role);
  const baseMission = enrichMission(context, member.mission || '', member.role);
  const mission = topologyInstructions(
    isolatedBaselineInstructions(baseMission, context), context.topologySession, context.request?.mode
  );
  const localModel = selectedModel(member, context.request);
  return {
    action: 'dispatch_worker',
    background: false,
    orchestratorId: context.orchestratorId,
    modelBudgetScope: selectedModelBudgetScope(member, context),
    missionId: context.missionId || null,
    workerId,
    mission,
    missionObjective: selectedMissionObjective(context),
    boundaryTestContract: selectedBoundaryContract(member, context),
    role: member.role,
    workerKind,
    variantIndex: member.variantIndex,
    localModel,
    localCodeWorker: selectedCodeWorker(member, context.request),
    localContextTokens: context.request?.localContextTokens,
    readOnlyWorkspaceEvidence: context.request?.readOnlyWorkspaceEvidence === true,
    ...selectedWorkerPolicy(context.request),
    localRoutingPolicy: selectedRoutingPolicy(member, localModel, context.request),
    missionScope: member.missionScope || context.request?.missionScope,
    organization: context.request?.organization,
    coordinationPolicy: selectedCoordinationPolicy(context),
    methodContract: member.methodContract,
    workerArtifactContract: member.workerArtifactContract || context.request?.workerArtifactContract || null,
    workerAssignment: member.workerAssignment, ...require('../src/services/qualityElevation/qualityMissionContract').qualityMissionFields(member),
    topologySessionId: context.topologySession?.sessionId || null,
    handoffContext: selectedHandoffContext(member, context),
    depends_on: selectedDependencies(member, context),
    pipeline_stage: selectedPipelineStage(member, context),
    missionCriteria: selectedMissionCriteria(member, context),
    model_tier: member.modelTier,
    capabilities: capabilities || [],
    capabilityManifest: capabilityManifest || null,
    toolLease: isolatedBaselineLease(context, toolLease),
    execution_budget: selectedBudget(member, context.request),
    workerTokenLimit: selectedBudget(member, context.request)?.tokens,
    timeoutMs: context.request?.timeoutMs,
    workspace_root: selectedWorkspaceRoot(context, member, parent),
    reuseChecked: true,
    reuseWorkerId: workerId,
    executor: selectedExecutor(context),
    ...localRuntimeFlag(member, context.request),
  };
}

function selectedMissionObjective(context) {
  const request = context.request || {};
  return [request.missionObjective, request.project_goal, request.projectGoal, context.task]
    .find(value => typeof value === 'string' && value.trim());
}

function selectedBoundaryContract(member, context) {
  return member.boundaryTestContract || context.request?.boundaryTestContract || null;
}

module.exports = { workerLaunchPayload, selectedBudget };
