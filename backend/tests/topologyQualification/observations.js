'use strict';

const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('node:util');

function execution(topology, plan) {
  if (topology === 'a_team') {
    const policy = plan.aTeam.executionPolicy;
    return { effective: policy.variant, policy: { authority: policy.authority, communication: policy.communication,
      stages: plan.dispatchWorkers.map(worker => worker.pipelineStage ?? null),
      consultations: plan.dispatchWorkers.map(worker => worker.consults || []),
      handoffs: plan.dispatchWorkers.map(worker => worker.contextHandoff || null) } };
  }
  if (topology === 'trinity') {
    const receipt = plan.trinity.variantSelection;
    return { effective: receipt.variant === 'composed' ? receipt.selectedPreset : receipt.variant,
      policy: receipt.experimentalDesign };
  }
  const component = plan.topologyComposition;
  const effective = topology === 'syncytium' ? component.variantPolicy.id : component.variant;
  const policy = operationalFields(component.variantPolicy);
  if (topology === 'syncytium') policy.actions = require('../../src/services/syncytium/variants/variantToolRouter')
    .ACTIONS[effective] || [];
  return { effective, policy };
}

function operationalFields(value) {
  const excluded = ['variant', 'variantId', 'name', 'selection', 'id', 'fit', 'description',
    'focus', 'maturity', 'version', 'label', 'variantSelection', 'reasons'];
  return Object.fromEntries(Object.entries(value).filter(([k]) => !excluded.includes(k)));
}

function observe(ctx) {
  const plan = ctx.morphogenesisPlan;
  const graph = plan.morphologyPatch.graph;
  const root = graph.nodes.find(node => node.nodeId === graph.rootNodeId);
  const workers = ctx.autonomyPlan.dispatchWorkers;
  const { effective, policy } = execution(plan.selectedTopology, ctx.autonomyPlan);
  return {
    prepared: ctx.normalizedMission.morphology.variantId, topology: plan.selectedTopology,
    selected: plan.selectedVariant, graph: root.variant, effective, policy,
    method: plan.variantSelection?.method, admission: plan.genomeAdmission.status,
    workers: workers.map(w => ({ role: w.role, chamber: w.chamber, kind: w.workerKind,
      genome: w.genomeRef, hash: w.genomeBinding?.contentHash, treatment: w.factorialCell?.factors })),
    tokenBudget: ctx.autonomyPlan.tokenPolicy.total
  };
}

function validate(row, expected) {
  assert.equal(row.topology, expected.topologyId);
  for (const phase of ['prepared', 'selected', 'graph', 'effective']) {
    assert.equal(row[phase], expected.variantId, phase + ' ' + JSON.stringify(expected));
  }
  assert.equal(row.admission, 'planned');
  assert.ok(row.workers.length > 0 && row.workers.every(w => w.genome && w.hash && w.role));
  assert.ok(Object.keys(row.policy).length > 0);
}

function differences(row, control) {
  const keys = new Set([...Object.keys(row.policy), ...Object.keys(control.policy)]);
  const changed = [...keys].filter(k => !isDeepStrictEqual(row.policy[k], control.policy[k]));
  if (!isDeepStrictEqual(row.workers, control.workers)) changed.push('workers');
  return changed;
}

module.exports = { observe, validate, differences };
