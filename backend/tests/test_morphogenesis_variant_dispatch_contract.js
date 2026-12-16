'use strict';

const assert = require('node:assert/strict');
const dispatch = require('../src/services/agentRuntimeAdapter/missionVariantDispatch');
const { activateMorphogenesisPlan } = require('../src/services/agentRuntimeAdapter/missionTopologyActivation');

const mismatch = { code: 'MORPHOGENESIS_TOPOLOGY_VARIANT_MISMATCH' };
const selection = { selectedTopology: 'a_team', selectedVariant: 'pipeline' };

function dedicated() {
  const plan = { aTeam: { executionPolicy: { variant: 'project_dag' } } };
  assert.throws(() => dispatch.assertDedicated(plan, selection), mismatch);
  plan.aTeam.executionPolicy.variant = 'pipeline';
  dispatch.assertDedicated(plan, selection);
  const trinity = { trinity: { variantSelection: { variant: 'composed', selectedPreset: 'pareto' } } };
  dispatch.assertDedicated(trinity, { selectedTopology: 'trinity', selectedVariant: 'pareto' });
  assert.throws(() => dispatch.assertDedicated(trinity,
    { selectedTopology: 'trinity', selectedVariant: 'controlled' }), mismatch);
}

async function specialized() {
  const ctx = { normalizedMission: { prompt: 'Compare symbionts.',
    fitContext: { capabilities: ['diversity'], hostAuthority: 'invalid', variantId: 'procedural' } },
    autonomyPlan: { dispatchWorkers: [] }, agentId: 'probe' };
  const graph = { rootNodeId: 'root', nodes: [{ topology: 'holobionte', nodeId: 'root' }] };
  const plan = { selectedTopology: 'holobionte', selectedVariant: 'adaptive-microbiome',
    morphologyPatch: { graph } };
  const composeMode = async ({ options }) => {
    assert.equal(options.variantId, 'adaptive-microbiome');
    assert.deepEqual(options.variantCapabilities, { capabilities: ['diversity'] });
    return { variant: 'procedural', members: [{ role: 'host' }] };
  };
  await assert.rejects(activateMorphogenesisPlan(ctx, plan, { composeMode }), mismatch);
  assert.deepEqual(ctx.autonomyPlan.dispatchWorkers, []);
  assert.throws(() => dispatch.assertComposition('syncytium', 'code', { variantPolicy: {} }), mismatch);
}

dedicated();
specialized().then(() => console.log('Variant dispatch identity: PASS'))
  .catch(error => { console.error(error); process.exitCode = 1; });
