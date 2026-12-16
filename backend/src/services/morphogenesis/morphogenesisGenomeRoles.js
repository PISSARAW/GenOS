'use strict';

const { accessFor, ACCESS_INTERNAL } = require('../capabilityAccessMatrix');
const technicalRoles = require('../aTeam/technicalDomainRules');
const { genomeAction } = require('./morphogenesisPlanActions');
const { KIND_CAPABILITIES } = require('../agents/workerKindService');
const { GENOS_CAPABILITIES } = require('../topologyCapabilityService');

// Only reviewed manifests may provide a structural role. Domain knowledge,
// tools and authority still come from the mission and its separate gates.
const specialist = 'biomimetique/biome_population_specialist';
const reviewers = 'biomimetique/biocenose_adversarial_reviewer';
const teamRoles = [...technicalRoles.map(item => item.role), 'literary_author', 'dramaturg', 'literary_critic'];
const providers = {
  a_team: {
    ...Object.fromEntries(teamRoles.map(role => [role, specialist])),
    security_reviewer: 'biomimetique/ateam_security_reviewer',
    integration_observer: 'biomimetique/ateam_integration_observer',
    literary_critic: reviewers
  },
  trinity: {
    direct: 'biomimetique/trinity_basic_world',
    structured: 'biomimetique/trinity_planned_world',
    falsification: 'biomimetique/trinity_self_correcting_world'
  },
  biome: {
    environment_mapper: 'biomimetique/biome_environment_mapper',
    resource_steward: 'biomimetique/biome_resource_steward',
    population_specialist: specialist,
    ecosystem_observer: 'biomimetique/biome_ecosystem_observer'
  },
  biocenose: {
    generator: 'biomimetique/biocenose_independent_solver',
    reviewer: reviewers,
    verifier: 'biomimetique/biocenose_consensus_observer',
    community_facilitator: 'biomimetique/biocenose_community_facilitator',
    independent_solver: 'biomimetique/biocenose_independent_solver',
    adversarial_reviewer: reviewers,
    consensus_observer: 'biomimetique/biocenose_consensus_observer'
  },
  holobionte: {
    specialist_symbiont: 'biomimetique/holobionte_specialist_symbiont',
    immune_symbiont: 'biomimetique/holobionte_immune_symbiont',
    memory_symbiont: 'biomimetique/holobionte_memory_symbiont'
  },
  syncytium: {
    shared_state_coordinator: 'biomimetique/syncytium_shared_state_coordinator',
    parallel_executor: specialist,
    consistency_guardian: 'biomimetique/syncytium_consistency_guardian',
    integration_executor: 'biomimetique/syncytium_integration_executor',
    code_semantic_reviewer: reviewers,
    causal_reconstructor: 'orchestration/causal_replay_engine',
    graph_analyzer: 'orchestration/dag_validator',
    transactional_validator: 'biomimetique/syncytium_consistency_guardian',
    epistemic_specialist: 'fondations/preuve_evidence'
  },
  rhizome: {
    rootless_coordinator: 'biomimetique/rhizome_rootless_coordinator',
    capability_offshoot: 'biomimetique/rhizome_capability_offshoot',
    local_bridge: 'biomimetique/rhizome_rootless_coordinator',
    boundary_scout: 'biomimetique/rhizome_boundary_scout'
  },
  metapopulation: {
    population_isolator: 'biomimetique/metapopulation_population_isolator',
    quorum_sensor: 'biomimetique/metapopulation_quorum_sensor',
    synaptic_adaptor: 'biomimetique/metapopulation_synaptic_adaptor',
    regeneration_steward: 'biomimetique/metapopulation_regeneration_steward'
  }
};

const reviewed = new Map([...new Set(Object.values(providers).flatMap(Object.values))].map(path => {
  const manifest = 'agents/' + path + '.agent.json';
  return [manifest, require('../../../../' + manifest)];
}));

function qualified(genome) {
  const manifest = reviewed.get(genome.provenance?.sourceManifest);
  return Boolean(manifest && genome.contentHash && genome.phenotypeHash
    && genome.phenotype?.role === manifest.identity.role
    && manifest.capabilities.every(trait => genome.capabilities.includes(trait)));
}

function capabilityLayers(requirements, explicit) {
  const entries = requirements.map(accessFor);
  return {
    infrastructure: entries.filter(item => item.level === ACCESS_INTERNAL),
    collective: entries.filter(item => item.level !== ACCESS_INTERNAL),
    requiredExpertise: explicit.filter(capability => !GENOS_CAPABILITIES.includes(capability))
  };
}

function capabilityNames(items) {
  if (!Array.isArray(items)) return [];
  return items.map(item => typeof item === 'string' ? item : item?.capability || item?.name);
}

function prepareRolePlan(plan, ctx, requirements) {
  const candidates = ctx.availableGenomes.filter(qualified).map(genome => ({
    id: genome.id, contentHash: genome.contentHash, phenotypeHash: genome.phenotypeHash,
    generation: genome.generation, lineageId: genome.lineageId, dnaStatus: genome.dnaStatus,
    manifest: genome.provenance.sourceManifest
  }));
  const explicit = capabilityNames(ctx.problemProfile?.capabilityRequirements);
  plan.genomeRoleContract = { ...capabilityLayers(requirements, explicit), candidates };
  plan.genotypeActions = [];
  plan.genomeAdmission = { status: candidates.length ? 'awaiting_roles' : 'blocked',
    actionCount: 0, eligibleRoles: candidates.length };
}

function chamber(worker) {
  const approach = worker.factorialCell?.factors?.approach;
  if (approach === 'planned') return 'structured';
  if (approach === 'direct') return 'direct';
  return worker.chamber;
}

function provider(topology, worker) {
  const role = topology === 'trinity' ? chamber(worker) : worker.role;
  if (!Object.hasOwn(providers, topology) || !Object.hasOwn(providers[topology], role)) return null;
  return 'agents/' + providers[topology][role] + '.agent.json';
}

function selectCandidate(candidates, manifest, worker) {
  const refs = [worker.genomeRef, worker.phenotype?.genomeRef, worker.genomeBinding?.genomeRef].filter(Boolean);
  return candidates.find(genome => genome.manifest === manifest && refs.every(ref => ref === genome.id)
    && (!worker.genomeBinding || worker.genomeBinding.contentHash === genome.contentHash));
}

function roleAction(plan, worker) {
  const topology = worker.morphologyTopology || plan.selectedTopology;
  const manifest = provider(topology, worker);
  const identity = [worker.morphologyNodeId, topology, worker.role, worker.label, worker.workerId];
  const agent = { id: JSON.stringify(identity) };
  const genome = selectCandidate(plan.genomeRoleContract.candidates, manifest, worker);
  if (!genome) return genomeAction({ agent, action: 'unresolved', parents: [], extra: {
    expectedOutputStatus: null, rollback: 'none', evidenceObligations: ['admissible_parent_required'],
    reason: manifest ? 'parent_unavailable' : 'role_contract_missing', manifest, role: worker.role, topology
  } });
  return genomeAction({ agent, action: 'reuse', parents: [genome], extra: {
    genomeRef: genome.id, manifest, role: worker.role, topology,
    requiredTraits: [...reviewed.get(manifest).capabilities],
    reasoning: 'Active parent matches the reviewed role manifest and its complete trait set.'
  } });
}

function bindRole(worker, action) {
  const binding = action.parentBindings[0];
  worker.genomeAdmission = 'admitted';
  worker.genomeRef = binding.genomeRef;
  worker.genomeBinding = { ...binding, status: 'active' };
  if (worker.workerAssignment) worker.workerAssignment = { ...worker.workerAssignment,
    genomeRef: binding.genomeRef, genomeBinding: worker.genomeBinding };
  const phenotype = typeof worker.phenotype === 'string' ? { preferredName: worker.phenotype } : worker.phenotype;
  worker.phenotype = { ...phenotype, genomeRef: binding.genomeRef };
}

function expertise(worker) {
  return [worker.domain, worker.subSystem, ...capabilityNames(worker.capabilities),
    ...capabilityNames(worker.expertise)].filter(Boolean);
}

function assertCoverage(plan, workers, mission) {
  const required = new Set([...plan.genomeRoleContract.requiredExpertise,
    ...capabilityNames(mission.capabilityRequirements), ...capabilityNames(mission.capability_requirements)]);
  const supplied = new Set(workers.flatMap(expertise));
  const missing = [...required].filter(name => !supplied.has(name));
  for (const worker of workers) {
    const traits = new Set([...expertise(worker), ...(KIND_CAPABILITIES[worker.workerKind] || [])]);
    const duties = [...capabilityNames(worker.workerRequirements?.requiredCapabilities),
      ...capabilityNames(worker.methodContract?.requiredCapabilities), ...capabilityNames(worker.requiredCapabilities)];
    missing.push(...duties.filter(capability => !traits.has(capability)));
  }
  if (!missing.length) return;
  plan.genomeAdmission = { status: 'blocked', missingCapabilities: missing };
  throw Object.assign(new Error('Explicit capabilities are not covered by the assigned roles.'), {
    code: 'MORPHOGENESIS_GENOME_CAPABILITY_MISSING', genomeAdmission: plan.genomeAdmission
  });
}

function bindRoles(plan, workers, mission = {}) {
  assertCoverage(plan, workers, mission);
  const pairs = workers.map(worker => ({ worker, action: roleAction(plan, worker) }));
  plan.genotypeActions = pairs.map(pair => pair.action);
  const unresolved = plan.genotypeActions.filter(action => action.action === 'unresolved');
  plan.genomeAdmission = { status: unresolved.length || !pairs.length ? 'blocked' : 'planned',
    actionCount: pairs.length, unresolved };
  if (plan.genomeAdmission.status === 'blocked') {
    throw Object.assign(new Error('No admissible genome for the requested topology roles.'), {
      code: 'MORPHOGENESIS_GENOME_PARENT_REQUIRED', genomeAdmission: plan.genomeAdmission
    });
  }
  for (const pair of pairs) bindRole(pair.worker, pair.action);
  return workers;
}

module.exports = { prepareRolePlan, bindRoles };
