'use strict';

const assert = require('node:assert/strict');
const contextFor = require('../bin/orchestratorMissionRuntimeContext.cjs');
const rules = require('../src/services/agentRuntimeAdapter/missionMorphogenesisRules');
const activation = require('../src/services/agentRuntimeAdapter/missionTopologyActivation');
const { buildMissionMorphogenesisInput } = require('../src/services/agentRuntimeAdapter/missionMorphogenesis');
const { planMorphogenesis } = require('../src/services/morphogenesis/morphogenesisPlannerService');
const { topologyExpression, parallelExpression } = require('../src/services/morphogenesis/expression/morphologyExpression');

const biological = ['biome', 'biocenose', 'holobionte', 'syncytium', 'rhizome', 'metapopulation'];
const conflict = { code: 'MORPHOGENESIS_TOPOLOGY_CONFLICT' };

function assertTwoPasses(topology) {
  const mission = { ...contextFor({ topology_id: topology }), native_objectives: [{ goal: 'Read an input.' }],
    prompt: 'Build a React interface and an Express API.', executionBudget: { tokens: 100000 } };
  const ctx = { normalizedMission: mission, agentId: 'selection-' + topology,
    contractRecord: { contract: { problem_profile: { hypotheses_count: 4, uncertainty: 0.9 } } },
    dispatchedAgent: { execution_mode: 'orchestrator' } };
  assert.equal(activation.shouldUseNativeMissionPlan(mission), false);
  const first = activation.seedMorphogenesisSelection(ctx);
  rules.assertSelection(mission, first);
  assert.equal(first.selectedTopology, topology);
  assert.equal(rules.permitsDedicatedPlan(mission, 'a_team'), false);
  assert.equal(rules.permitsDedicatedPlan(mission, 'trinity'), false);
  ctx.autonomyPlan = { aTeam: { activated: true }, trinity: { activated: true } };
  const second = planMorphogenesis(buildMissionMorphogenesisInput(ctx));
  rules.assertSelection(mission, second);
  assert.equal(second.selectedTopology, topology);
  assert.throws(() => rules.assertSelection(mission, { ...second, selectedTopology: 'a_team' }), conflict);
}

function assertDeclaredChoices() {
  const request = { topologyId: 'biome', missionCapabilityPlan: { topology: 'a_team' } };
  assert.equal(contextFor(request).topologyId, 'biome');
  assert.equal(contextFor({ trinityMode: 'explicit' }).topologyId, 'trinity');
  assert.equal(contextFor({ aTeamMode: 'explicit' }).topologyId, 'a_team');
  assert.equal(contextFor({ morphology_topology: 'biocenose' }).topologyId, 'biocenose');
  assert.equal(contextFor({ mission_capability_plan: { topology: 'holobionte' } }).topologyId, 'holobionte');
  assert.equal(contextFor({ morphology_expression: topologyExpression('rhizome') }).topologyId, 'rhizome');
  assert.equal(contextFor({ topologyContract: { mode: 'syncytium' } }).topologyId, 'syncytium');
  for (const other of [{ topology: 'rhizome' }, { topology_id: 'syncytium' }, { aTeamMode: 'explicit' },
    { topologyContract: { mode: 'trinity' } }, { morphologyExpression: topologyExpression('a_team') },
    { missionCapabilityPlan: { topologyContract: { mode: 'metapopulation' } } }]) {
    assert.throws(() => contextFor({ ...request, ...other }), conflict);
  }
  assert.throws(() => contextFor({ topologyId: 'not_registered' }), conflict);
  assert.throws(() => contextFor({ topologyId: ['biome'] }), conflict);
}

function assertDedicatedRejections() {
  for (const [topologyId, field] of [['trinity', 'trinity'], ['a_team', 'aTeam']]) {
    const plan = { [field]: { activated: false, reason: 'Gate refused.' }, dispatchWorkers: [{}] };
    const mission = contextFor({ topologyId });
    assert.throws(() => rules.assertDedicatedReady(mission, plan),
      { code: 'MORPHOGENESIS_TOPOLOGY_INCOMPATIBLE', requested: topologyId, reason: 'Gate refused.' });
    plan[field].activated = true;
    rules.assertDedicatedReady(mission, plan);
    plan.dispatchWorkers = [];
    assert.throws(() => rules.assertDedicatedReady(mission, plan), { code: 'MORPHOGENESIS_TOPOLOGY_INCOMPATIBLE' });
  }
}

function assertImplicitAndComposite() {
  const mission = { ...contextFor({}), proposedTopology: 'rhizome', morphology: { topology: 'biome' } };
  assert.equal(rules.requestedTopology(mission), null);
  assert.equal(rules.permitsDedicatedPlan(mission, 'a_team'), true);
  assert.equal(rules.proposedTopology({ mission, plan: { aTeam: { activated: true } } }), 'a_team');
  const expression = parallelExpression([topologyExpression('biome'), topologyExpression('rhizome')]);
  const composite = contextFor({ morphology_expression: expression, native_objectives: [{ goal: 'Check.' }] });
  rules.bindRequest(composite);
  assert.equal(activation.shouldUseNativeMissionPlan(composite), false);
  assert.equal(rules.permitsDedicatedPlan(composite, 'a_team'), false);
  assert.equal(rules.permitsDedicatedPlan(composite, 'trinity'), false);
  assert.throws(() => contextFor({ ...composite, topologyId: 'a_team' }), conflict);
}

for (const topology of biological) assertTwoPasses(topology);
assertDeclaredChoices();
assertDedicatedRejections();
assertImplicitAndComposite();
console.log('Topology priority, conflicts, implicit and composite dispatch: PASS');
