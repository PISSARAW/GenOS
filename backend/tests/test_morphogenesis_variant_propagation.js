'use strict';

const assert = require('node:assert/strict');
const helpers = require('../bin/orchestratorMissionHelpers.cjs');
const { MorphogenesisRuntime } = require('../src/services/morphogenesis/morphogenesisRuntime');
const { planMorphogenesis } = require('../src/services/morphogenesis/morphogenesisPlannerService');
const { createTopologyRegistry } = require('../src/services/morphogenesis/registry/topologyRegistry');
const { resolveRequestedProfile } = require('../src/services/morphogenesis/registry/topologyProfileService');
const { buildMissionMorphogenesisInput } = require('../src/services/agentRuntimeAdapter/missionMorphogenesis');
const variants = require('../src/services/agentRuntimeAdapter/missionVariantSelection');
const { prepareDispatchPolicy } = require('../src/services/aTeam/dispatchPolicyService');
const registry = createTopologyRegistry();
const runtime = new MorphogenesisRuntime();
const mismatch = { code: 'MORPHOGENESIS_TOPOLOGY_VARIANT_MISMATCH' };

function plan(normalizedMission, autonomyPlan) {
  const input = buildMissionMorphogenesisInput({ normalizedMission, autonomyPlan, agentId: 'selection-probe' });
  return planMorphogenesis(input);
}

async function checkPropagation(topologyId, variantId) {
  const prompt = 'Build a React interface and an Express API.';
  const morphology = await runtime.prepareMorphology({}, { topologyId, variantId, mission: prompt });
  const original = structuredClone(morphology);
  const mission = { topologyId, morphology, prompt, executionBudget: { tokens: 100000 } };
  const seed = plan(mission);
  variants.bindSelection({ normalizedMission: mission, morphogenesisSelection: seed });
  const final = plan(mission, { profile: { uncertainty: 0.9, hypotheses_count: 4 } });
  const nodes = final.morphologyPatch.graph.nodes;
  assert.equal(nodes.length, 1);
  assert.equal(final.selectedVariant, variantId);
  assert.equal(nodes[0].variant, variantId);
  assert.deepEqual(nodes[0].localProfile.effectiveParameters, registry.variants.resolve(topologyId, variantId).parameters);
  assert.deepEqual(final.variantParameters, original.topologyProfile.effectiveParameters);
  assert.deepEqual(final.variantSelection, original.variantSelection);
  assert.deepEqual(morphology, original);
}

function checkConflicts() {
  const topologyId = 'trinity';
  const topologyProfile = { baseTopology: topologyId };
  const variantId = 'adversarial';
  const resolve = () => resolveRequestedProfile({ topologyProfile, variantId }, topologyId, registry.variants);
  assert.equal(resolve().selectedVariant.variantId, variantId);
  assert.equal(topologyProfile.structuralVariants, undefined);
  topologyProfile.structuralVariants = ['controlled'];
  assert.throws(resolve, mismatch);
  assert.throws(() => plan({ topologyId, variantId, trinityVariant: 'pareto' }), mismatch);
  assert.throws(() => plan({ topologyId, variantId: 'unknown' }), /Invalid topology profile/);
  assert.throws(() => plan({ topologyId, topologyProfile: { baseTopology: 'biome' } }),
    { code: 'MORPHOGENESIS_TOPOLOGY_CONFLICT' });
}

async function checkAutomatic() {
  const mission = { topologyId: 'a_team', prompt: 'Build a React interface and an Express API.' };
  const seed = plan(mission);
  variants.bindSelection({ normalizedMission: mission, morphogenesisSelection: seed });
  const final = plan(mission);
  assert.deepEqual(final.variantSelection, seed.variantSelection);
  const members = ['front', 'back'].map(label => ({ label, role: label, mission: mission.prompt }));
  const { policy } = prepareDispatchPolicy({ mission, members });
  assert.equal(policy.variant, seed.selectedVariant);
  assert.equal(policy.evidence.explicit, false);
  assert.equal(variants.trinityVariant({ ...mission, variant_id: 'pipeline' }), undefined);
  const implicit = { userTopologyRequested: false, prompt: mission.prompt, proposedTopology: 'a_team' };
  variants.bindSelection({ normalizedMission: implicit, morphogenesisSelection: seed });
  const revised = plan(implicit, { trinity: { activated: true } });
  assert.equal(revised.selectedTopology, 'trinity');
  assert.notEqual(revised.selectedVariant, seed.selectedVariant);
  const team = { aTeam: { activated: true, executionPolicy: { variant: 'project_dag' } } };
  const biological = { userTopologyRequested: false, prompt: mission.prompt, proposedTopology: 'biome' };
  variants.bindSelection({ normalizedMission: biological, morphogenesisSelection: plan(biological) });
  const teamPlan = plan(biological, team);
  assert.equal(teamPlan.selectedVariant, 'project_dag');
  assert.equal(teamPlan.variantSelection.method, 'team_policy');
  assert.throws(() => plan({ topologyId: 'a_team', variantId: 'pipeline' }, team), mismatch);
}

async function checkOptions() {
  const request = { topologyId: 'trinity', variantId: 'adaptive', sessionOptions: { schema: {} },
    trinity_adaptive_budget: { continuationPool: 500 }, configuration: { levels: 3 },
    fitContext: { capabilities: ['stable-core'], localEngineAvailable: true, hostAuthority: 'invalid' } };
  const mission = await helpers.startOrchestratorMission({ id: 'selection-probe', request, policyRequest: request,
    strategyContract: { contract: {} }, enhancedPrompt: 'Probe', runtime: { startMission: input => input } });
  assert.equal(variants.trinityVariant(mission), 'adaptive');
  assert.deepEqual(mission.topologySessionOptions, request.sessionOptions);
  assert.deepEqual(mission.topologyConfiguration, request.configuration);
  assert.deepEqual(mission.trinityAdaptiveBudget, request.trinity_adaptive_budget);
  assert.deepEqual(mission.fitContext, { capabilities: ['stable-core'], localEngineAvailable: true });
}

async function main() {
  checkConflicts();
  await checkAutomatic();
  await checkOptions();
  let count = 0;
  for (const topology of registry.list()) {
    for (const variant of registry.variants.list(topology).filter(id => id !== 'default')) {
      await checkPropagation(topology, variant);
      count++;
    }
  }
  assert.equal(count, 99);
  console.log('Variant propagation: 99 explicit profiles, automatic selection, conflicts and options passed.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
