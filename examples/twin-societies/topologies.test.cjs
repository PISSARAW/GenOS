'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const world = require('./world.cjs');
const topology = require('./topologies.cjs');

function observed(change = () => {}) {
  const state = world.initialize(123);
  change(state, state.agents[0]);
  return world.observation(state, state.agents[0]);
}

test('native morphology ranking drives a legal Rhizome route when observed exploration is viable', () => {
  const obs = observed();
  const result = topology.prepare(obs);
  const suggestion = result.context.morphology.guidance;
  assert.equal(result.receipt.recommended, 'rhizome');
  assert.equal(result.receipt.planned, 'rhizome');
  assert.equal(result.receipt.fullTopology, 'biome');
  assert.equal(result.receipt.fullTransitionExecuted, false);
  assert.equal(result.receipt.mechanism, 'rhizome.routePlanner');
  assert.equal(result.receipt.routing.verdict, 'route_selected');
  assert.ok(obs.choices.some(a => a.id === suggestion.suggestedChoice));
  assert.equal(result.receipt.evidence, `sha256:${world.hash(obs)}`);
  assert.ok(result.receipt.rankings.some(r => r.topology === 'trinity'));
});

test('native resolver responds to resource pressure, no exploration routing is invented', () => {
  const obs = observed((state, person) => {
    person.hunger = 95;
    person.energy = 4;
    person.food = 0;
  });
  const result = topology.prepare(obs);
  assert.equal(result.receipt.recommended, 'biome');
  assert.equal(result.context.morphology.guidance, null);
  assert.equal(result.receipt.routing, null);
  assert.equal(result.receipt.profile.resource_allocation_focus, 1);
});

test('governance allows a local action and evidence-bounds a shared action', () => {
  const obs = observed();
  const ordinary = topology.authorize(obs, { choice: 'rest', message: '' });
  const social = topology.authorize(obs, { choice: 'talk:a2', message: 'Bonjour' });
  assert.equal(ordinary.allowed, true);
  assert.equal(ordinary.receipt.verdict, 'APPROVE');
  assert.equal(social.allowed, true);
  assert.equal(social.receipt.verdict, 'BOUNDED_APPROVE');
  assert.equal(social.receipt.provenance.reason, 'provenance-complete');
  assert.ok(social.receipt.evidenceRefs.includes(`sha256:${world.hash(obs)}`));
});

test('unknown decisions are rejected without invoking any human or alternate worker', () => {
  const obs = observed();
  const result = topology.authorize(obs, { choice: 'external:send', message: 'not a local action' });
  assert.equal(result.allowed, false);
  assert.equal(result.receipt.provenance.verdict, 'DENY');
  assert.equal(result.receipt.evidenceRefs.length, 0);
});

test('route effect is not counted unless the verified world action followed it', () => {
  const morphology = topology.prepare(observed()).receipt;
  const action = morphology.routing.route.edgeIds[0];
  assert.equal(topology.outcome(morphology, { choice: action, valid: true }).verifiedApplied, false);
  assert.equal(topology.outcome(morphology, { choice: 'wait', valid: true, receipt: { status: 'verified' } }).routeFollowed, false);
  assert.equal(topology.outcome(morphology, { choice: action, valid: true, receipt: { status: 'verified' } }).verifiedApplied, true);
});
