'use strict';

const KINDS = Object.freeze({
  scout_cell: ['Sensory', 'scout_observation', 'ScoutCell'],
  resident_daemon: ['Sensory', 'dossier', 'ResidentDaemon'],
  bounded_worker: ['Execution', 'dossier', 'BoundedWorker'],
  adaptive_worker: ['Execution', 'dossier', 'AdaptiveWorker'],
  specialist: ['Execution', 'dossier', 'Specialist'],
  procedural_executor: ['Execution', 'dossier', 'BoundedWorker'],
  symbiotic_worker: ['Execution', 'dossier', 'BoundedWorker'],
  verifier_worker: ['Epistemic', 'verification_report', 'Verifier'],
  red_worker: ['Epistemic', 'verification_report', 'Verifier'],
  experimental_worker: ['Epistemic', 'experiment_record', 'BoundedWorker'],
  formal_worker: ['Epistemic', 'formal_certificate', 'BoundedWorker'],
  synthesis_worker: ['Epistemic', 'synthesis_dossier', 'Verifier'],
  creative_worker: ['AdaptiveRepair', 'creative_candidate', 'BoundedWorker'],
  medical_worker: ['AdaptiveRepair', 'clinical_report', 'Verifier'],
  recovery_worker: ['AdaptiveRepair', 'dossier', 'BoundedWorker'],
  forensic_worker: ['AdaptiveRepair', 'causal_dossier', 'Verifier'],
  liaison_worker: ['Organizational', 'dossier', 'BoundedWorker'],
  teaching_worker: ['Organizational', 'training_packet', 'Verifier'],
  math_worker: ['Epistemic', 'formal_certificate', 'BoundedWorker'],
  sub_orchestrator: ['Organizational', 'dossier', 'SubOrchestrator']
});

const KIND_CAPABILITIES = Object.freeze({
  scout_cell: ['observe'], resident_daemon: ['observe', 'execute'],
  bounded_worker: ['execute', 'scoped_execution'], adaptive_worker: ['execute', 'scoped_execution', 'adaptive_strategy', 'domain_specialization'],
  specialist: ['execute', 'analyze', 'domain_specialization'], procedural_executor: ['execute', 'scoped_execution', 'deterministic_procedure', 'domain_specialization'],
  symbiotic_worker: ['execute', 'host_bound'], verifier_worker: ['analyze', 'verify'],
  red_worker: ['analyze', 'verify', 'adversarial_review', 'domain_specialization'], experimental_worker: ['execute', 'scoped_execution', 'experiment', 'measure', 'domain_specialization'],
  formal_worker: ['execute', 'scoped_execution', 'formal_proof', 'domain_specialization'], synthesis_worker: ['analyze', 'synthesize', 'preserve_provenance'],
  creative_worker: ['create_candidate'], medical_worker: ['analyze', 'clinical_context'],
  recovery_worker: ['execute', 'recover'], forensic_worker: ['analyze', 'causal_analysis'],
  liaison_worker: ['coordinate', 'handoff'], teaching_worker: ['analyze', 'teach'],
  math_worker: ['execute', 'scoped_execution', 'formal_proof'],
  sub_orchestrator: ['analyze', 'coordinate', 'delegate']
});

const METHOD_CAPABILITIES = Object.freeze({
  ...require('./workerNativeMethodCapabilities'),
  lpt: ['deterministic_procedure'], greedy: ['deterministic_procedure'], greedy_search: ['deterministic_procedure'],
  dynamic_programming: ['deterministic_procedure'], subset_sum: ['deterministic_procedure'],
  local_search: ['deterministic_procedure'], constraint_programming: ['deterministic_procedure'],
  evolutionary_search: ['adaptive_strategy'], genetic_algorithm: ['adaptive_strategy'],
  formal_proof: ['formal_proof'], theorem_proving: ['formal_proof'],
  verify_procedure: ['verify'],
  falsify_procedure: ['adversarial_review'],
  measure_lpt: ['experiment', 'measure'],
  synthesize_claims: ['synthesize', 'preserve_provenance'],
  monitor_samples: ['observe', 'execute'],
  scan_literal: ['observe'],
  teach_subset_sum: ['teach'],
  clinical_review: ['clinical_context'],
  experimental_design: ['experiment'], controlled_experiment: ['experiment'],
  adversarial_review: ['adversarial_review'], threat_modeling: ['adversarial_review'],
  causal_analysis: ['causal_analysis'], trace_declared_causes: ['causal_analysis'],
  recovery: ['recover'], recolonization: ['recover'],
  synthesis: ['synthesize'], creative_writing: ['create_candidate']
});

const ROLE_ALIASES = Object.freeze({
  worker: 'bounded_worker', implementation: 'bounded_worker', frontend_developer: 'bounded_worker',
  frontend_engineer: 'bounded_worker', backend_engineer: 'bounded_worker', data_engineer: 'bounded_worker',
  quality_engineer: 'bounded_worker', operations_engineer: 'bounded_worker', ai_engineer: 'bounded_worker',
  product_specialist: 'bounded_worker', research_scientist: 'bounded_worker',
  security_reviewer: 'red_worker', integration_observer: 'scout_cell', mathematician: 'math_worker',
  autonomous_orchestrator: 'sub_orchestrator',
  independent_reviewer: 'verifier_worker', neutral_observer: 'scout_cell',
  verifier: 'verifier_worker',
  red_team: 'red_worker', blue_team: 'verifier_worker', analyst: 'verifier_worker',
  recovery_specialist: 'recovery_worker', contract_auditor: 'verifier_worker',
  parallel_executor: 'bounded_worker', self_correcting_implementation: 'adaptive_worker',
  strategist: 'sub_orchestrator', literary_author: 'creative_worker',
  direct_author: 'creative_worker', planned_author: 'creative_worker',
  self_correcting_literary_author: 'creative_worker',
  basic_implementation: 'bounded_worker', interview_plan_implementation: 'specialist',
  baseline_product_designer: 'bounded_worker', planned_product_designer: 'specialist',
  usability_critic: 'verifier_worker',
  baseline_security_engineer: 'bounded_worker', threat_model_engineer: 'specialist',
  adversarial_security_engineer: 'red_worker',
  baseline_data_engineer: 'bounded_worker', planned_data_engineer: 'specialist',
  data_validation_engineer: 'verifier_worker',
  dramaturg: 'creative_worker', literary_critic: 'verifier_worker',
  ux_designer: 'specialist', backend_architect: 'specialist', security_engineer: 'specialist',
  network_analyst: 'specialist', windows_analyst: 'specialist',
  threat_analyst: 'red_worker', forensic_analyst: 'forensic_worker',
  remediation_planner: 'specialist', independent_auditor: 'verifier_worker'
});
const { artifactInstruction } = require('./workerArtifactContract');
const { workerPolicy } = require('./workerPolicyService');
const { workerResources } = require('./workerResourcePolicy');
const PROMPT_RULES = Object.freeze({
  scout_cell: 'Observe only. Return structured observations, references, confidence, and uncertainties; do not execute or modify files.',
  resident_daemon: 'Monitor the assigned territory and report findings with evidence; do not make mission decisions.',
  bounded_worker: 'Complete only the assigned scope using the current tool lease; return evidence and provenance.',
  adaptive_worker: 'Use only the contract strategies and change strategy within the stated budget.',
  specialist: 'Work within the declared niche and state when the task falls outside it.',
  procedural_executor: 'Use deterministic procedures only and return solver receipts.',
  symbiotic_worker: 'Use only procedures and capabilities granted by the host contract.',
  verifier_worker: 'Verify independently and return Accept, Reject, or Unresolved with reproduction evidence.',
  red_worker: 'Act as an adversarial reviewer; report falsifiable failure cases and cite their reproduction receipts.',
  experimental_worker: 'State the hypothesis and protocol, record measurements, and preserve uncertainty.',
  formal_worker: 'Return a formal certificate for the exact claim and cite the supplied or executed solver receipt; never invent a solver run.',
  synthesis_worker: 'Synthesize the dossiers while preserving material disagreements and provenance.',
  creative_worker: 'Return a candidate with assumptions and a falsification test in the creative_candidate contract; do not use an alternate creative artifact format or promote it.',
  medical_worker: 'For a synthetic educational vignette only, give non-diagnostic considerations with uncertainty and a safety note; do not diagnose or recommend treatment.',
  recovery_worker: 'Use only the leased recovery action, then report the restored state and remaining risks.',
  forensic_worker: 'Reconstruct only causal links supported by incident receipts; separate observed facts from hypotheses.',
  liaison_worker: 'Bridge the assigned groups with a concise handoff that preserves source references.',
  teaching_worker: 'Transmit only a validated procedure with prerequisites, steps, and supporting evidence.',
  math_worker: 'Compute the requested mathematical expression deterministically and return exact closed-form results with a solver receipt; never invent or approximate without flagging it as numeric.',
  sub_orchestrator: 'Coordinate only this subgraph; do not alter global topology or promote results; honor spawn and depth ceilings.'
});
const AUTHORITY_OVERRIDES = Object.freeze({
  resident_daemon: { execute: true },
  specialist: { write: false },
  creative_worker: { execute: false },
  synthesis_worker: { execute: false },
  liaison_worker: { execute: false },
  // The base contract stays non-delegating; worker creation may grant the
  // separate, bounded sub-orchestrator contract before persistence.
  sub_orchestrator: { write: false, spawn: false, delegate: false }
});

function normalize(value) {
  return String(value || '').trim().replace(/([a-z])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase();
}

function resolveWorkerKind(explicitKind, role) {
  const explicit = normalize(explicitKind);
  if (explicit) {
    if (!Object.hasOwn(KINDS, explicit)) throw Object.assign(new Error(`Unknown worker kind '${explicitKind}'.`), { code: 'UNKNOWN_WORKER_KIND' });
    return explicit;
  }
  const normalizedRole = normalize(role);
  if (!normalizedRole) return 'bounded_worker';
  if (Object.hasOwn(KINDS, normalizedRole)) return normalizedRole;
  if (Object.hasOwn(ROLE_ALIASES, normalizedRole)) return ROLE_ALIASES[normalizedRole];
  throw Object.assign(new Error(`Unknown worker role '${role}'.`), { code: 'UNKNOWN_WORKER_KIND' });
}

function kindDefinition(kind) {
  const resolved = resolveWorkerKind(kind);
  const [family, artifact, authorityPhenotype] = KINDS[resolved];
  return { kind: resolved, family, artifact, authorityPhenotype };
}

function applyAuthorityOverrides(kind, profile = {}, mission = {}) {
  const resolvedKind = resolveWorkerKind(kind);
  const directWrite = mission.writeLease === true && resolvedKind === 'bounded_worker';
  return { ...profile, write: directWrite, ...(AUTHORITY_OVERRIDES[resolvedKind] || {}) };
}

function assertMethodCompatibility(kind, methodContract) {
  if (!methodContract) return true;
  const required = requiredMethodCapabilities(methodContract);
  const available = KIND_CAPABILITIES[resolveWorkerKind(kind)] || [];
  const missing = required.filter((capability) => !available.includes(capability));
  if (missing.length) {
    throw Object.assign(new Error(`Worker kind '${kind}' cannot satisfy method '${methodContract.methodId}'; missing capabilities: ${missing.join(', ')}.`), {
      code: 'WORKER_METHOD_INCOMPATIBLE', requiredCapabilities: missing
    });
  }
  return true;
}

function requiredMethodCapabilities(methodContract) {
  if (methodContract.version !== 1) throw methodContractError();
  if (typeof methodContract.methodId !== 'string' || !methodContract.methodId.trim()) throw methodContractError();
  const methodId = normalize(methodContract.methodId);
  const supplied = Array.isArray(methodContract.requiredCapabilities) ? methodContract.requiredCapabilities : [];
  const required = [...new Set([...(METHOD_CAPABILITIES[methodId] || []), ...supplied])];
  if (methodId !== 'prompt_defined' && methodId !== 'verify_worker_artifact' && !required.length) {
    throw Object.assign(new Error(`Method '${methodId}' has no registered worker capability.`), { code: 'WORKER_METHOD_UNSUPPORTED' });
  }
  return required;
}

function methodContractError() {
  return Object.assign(new Error('Method contract must declare version 1 and a methodId.'), { code: 'WORKER_METHOD_CONTRACT_INVALID' });
}

function workerMissionContract(mission, kind) {
  const specialtyNiche = resolveSpecialtyNiche(mission);
  const hostContractId = resolveHostContractId(mission);
  const hostCapabilities = resolveHostCapabilities(mission);
  if (kind === 'specialist' && !specialtyNiche) {
    throw Object.assign(new Error('Specialist workers require an explicit niche.'), { code: 'SPECIALIST_NICHE_REQUIRED' });
  }
  if (kind === 'symbiotic_worker' && (!hostContractId || !hostCapabilities.length)) {
    throw Object.assign(new Error('Symbiotic workers require a host contract and an explicit capability set.'), { code: 'SYMBIOTIC_HOST_CONTRACT_REQUIRED' });
  }
  return {
    ...missionContractFields(mission),
    specialtyNiche, hostContractId, hostCapabilities
  };
}

function assignedField(mission, key) {
  return mission[key] || mission.workerAssignment?.[key] || null;
}

function assignmentContractFields(mission) {
  return {
    externalCreditLease: assignedField(mission, 'externalCreditLease'),
    externalCredit: assignedField(mission, 'externalCredit'),
    regulatoryExternalRecovery: assignedField(mission, 'regulatoryExternalRecovery'),
    nicheDomain: assignedField(mission, 'nicheDomain'),
    hostId: assignedField(mission, 'hostId')
  };
}

function missionContractFields(mission) {
  return {
    ...missionScopeFields(mission), ...assignmentContractFields(mission),
    allowedStrategies: mission.allowedStrategies,
    allowedEvidenceRefs: mission.allowedEvidenceRefs,
    ...require('./workerResourcePolicy').qualityAllocation(mission),
    ...require('./workerResourcePolicy').timeAllocation(mission),
    ...(mission.gvxTrialContext ? require('../gvxTrialRuntimeProfile').missionFields(mission.gvxTrialContext) : {}),
    methodContract: mission.methodContract,
    codeVerificationContract: mission.codeVerificationContract || null,
    boundaryTestContract: require('../codeBoundaryContract').read(mission),
    workerArtifactContract: mission.workerArtifactContract || null,
    regulatoryRecovery: mission.regulatoryRecovery || null,
    topologySessionId: mission.topologySessionId || null,
    communicationRequired: missionRequiresCommunication(mission),
    writeLease: mission.writeLease === true
      || (mission.executionPolicy?.allowFileEdits === true && mission.workspaceProvisioned === true)
  };
}

function missionRequiresCommunication(mission) {
  if (mission.communicationRequired === true) return true;
  const cadence = mission.coordinationPolicy?.communicationCadence || mission.communicationCadence;
  return String(cadence || '').toLowerCase() === 'continuous_sync';
}

function missionScopeFields(mission) {
  return { objective: mission.prompt || mission.currentTask || '',
    scope: mission.scope || mission.workspaceRoot || '',
    recoveryLease: mission.recoveryLease || mission.workerAssignment?.recoveryLease || null };
}

function resolveHostContractId(mission) {
  return mission.hostContractId || mission.workerAssignment?.hostContractId || null;
}

function resolveHostCapabilities(mission) {
  const capabilities = mission.hostCapabilities || mission.workerAssignment?.hostCapabilities;
  return Array.isArray(capabilities) ? [...new Set(capabilities.filter((item) => typeof item === 'string' && item.trim()))] : [];
}

function resolveSpecialtyNiche(mission) {
  const assignment = mission.workerAssignment || {};
  const parameters = mission.methodContract?.parameters || {};
  const niche = [mission.specialtyNiche, assignment.specialtyNiche, mission.nicheDomain, mission.niche, mission.domain,
    assignment.nicheDomain, assignment.niche, assignment.domain, parameters.niche, parameters.domain]
    .find((item) => typeof item === 'string' && item.trim());
  return typeof niche === 'string' && niche.trim() ? niche.trim() : null;
}

function workerAuthorityContract(kind, authorities, mission) {
  return {
    read: Boolean(authorities.read), analyze: Boolean(authorities.analyze),
    execute: Boolean(authorities.execute), write: Boolean(authorities.write),
    spawn: false, delegate: false, promote: Boolean(authorities.promote), topology: false,
    topologySession: Boolean(mission.topologySessionId),
    strategy: ['adaptive_worker', 'specialist', 'sub_orchestrator'].includes(kind),
    communicate: missionRequiresCommunication(mission)
      || ['resident_daemon', 'bounded_worker', 'adaptive_worker', 'specialist', 'verifier_worker', 'red_worker', 'liaison_worker', 'sub_orchestrator'].includes(kind)
  };
}

function workerLimits(kind, subOrchestrator) {
  const policy = workerPolicy(kind);
  const maxIterations = Object.hasOwn(policy, 'maxIterations') ? policy.maxIterations : 10;
  const limits = { ...policy };
  delete limits.maxTokens;
  delete limits.maxQualityTokens;
  delete limits.maxTimeMs;
  delete limits.maxCpuMs;
  delete limits.executionMode;
  return { ...limits, maxIterations, ...(subOrchestrator ? { maxIterations: 30 } : {}) };
}

function buildWorkerContract(kind, mission = {}) {
  const definition = kindDefinition(kind);
  assertMethodCompatibility(definition.kind, mission.methodContract);
  const profile = require('./phenotypeRegistryService').getAuthorityProfile(definition.authorityPhenotype) || {};
  const authorities = applyAuthorityOverrides(definition.kind, profile, mission);
  const subOrchestrator = definition.kind === 'sub_orchestrator';
  return {
    version: 1,
    identity: { workerKind: definition.kind, parentId: mission.orchestratorAgentId || mission.parentAgentId || null },
    mission: workerMissionContract(mission, definition.kind),
    assignment: mission.workerAssignment || null,
    authority: workerAuthorityContract(definition.kind, authorities, mission),
    spawnBudget: 0,
    delegationDepth: 0,
    evidence: { requiredArtifacts: [definition.artifact], provenanceRequired: true },
    niche: { domain: definition.kind === 'specialist' ? (resolveSpecialtyNiche(mission) || 'declared_niche') : null },
    expressedCapabilities: expressedCapabilitiesFor(definition.kind),
    limits: workerLimits(definition.kind, subOrchestrator),
    resources: workerResources(definition.kind, mission), ...require('../qualityElevation/qualityMissionContract').qualityWorkerFields(mission)
  };
}

const EXPRESSED_CAPABILITIES = Object.freeze({
  specialist: ['niche_analysis'],
  symbiotic_worker: ['procedural_host'],
  red_worker: ['adversarial_review'],
  synthesis_worker: ['synthesize', 'preserve_provenance'],
  forensic_worker: ['causal_analysis'],
  experimental_worker: ['experiment', 'measure'],
  formal_worker: ['formal_proof'],
  procedural_executor: ['deterministic_procedure'],
  creative_worker: ['create_candidate'],
  recovery_worker: ['recover'],
  liaison_worker: ['coordinate', 'handoff'],
  teaching_worker: ['teach']
});

function expressedCapabilitiesFor(kind) {
  return [...(EXPRESSED_CAPABILITIES[kind] || [])];
}

function grantBoundedDelegation(contract, limit = 5) {
  if (contract.identity?.workerKind !== 'sub_orchestrator') return contract;
  if (!Number.isSafeInteger(limit) || limit < 0 || limit > 5) throw Object.assign(new Error('Delegation limit must be an integer between zero and five.'), { code: 'SUBORCHESTRATOR_CHILD_LIMIT' });
  if (limit === 0) return contract;
  const allocated = contract.resources?.maxDelegatedTokens ?? contract.resources?.maxTokens;
  if (!Number.isSafeInteger(allocated) || allocated < 1) {
    throw Object.assign(new Error('Sub-orchestrator needs a positive model-token allocation.'), { code: 'SUBORCHESTRATOR_TOKEN_LIMIT' });
  }
  contract.authority.spawn = true;
  contract.authority.delegate = true;
  contract.authority.communicate = true;
  contract.spawnBudget = limit;
  contract.delegationDepth = 1;
  contract.delegationExpiresAt = Date.now() + 3600000;
  contract.limits = { ...contract.limits, maxChildren: limit, maxTokens: Math.min(10000, allocated) };
  return contract;
}

function promptRule(kind) {
  return PROMPT_RULES[resolveWorkerKind(kind)];
}

function evidenceRule(contract) {
  return artifactInstruction(contract);
}

module.exports = { KINDS, KIND_CAPABILITIES, METHOD_CAPABILITIES, ROLE_ALIASES, PROMPT_RULES, AUTHORITY_OVERRIDES, normalize, resolveWorkerKind, kindDefinition, applyAuthorityOverrides, assertMethodCompatibility, requiredMethodCapabilities, buildWorkerContract, workerAuthorityContract, grantBoundedDelegation, promptRule, evidenceRule };
