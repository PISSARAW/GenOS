'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const world = require('./world.cjs');
const social = require('./social-topology.cjs');

function perform(state, agent, decision) {
  assert.equal(world.apply(state, agent, { decision: { message: '', ...decision } }).valid, true);
}

function society() {
  const state = world.initialize(123);
  world.startRound(state);
  return { state, roster: state.agents.map(agent => agent.id) };
}

function proposalSociety() {
  const { state, roster } = society();
  roster.slice(0, 3).forEach(id => perform(state, id, { choice: 'move:place' }));
  perform(state, roster[0], { choice: 'propose', message: 'Un jardin pour tous' });
  return { state, roster };
}

function inspect(state, roster, index = 0) {
  return social.prepare(world.observation(state, state.agents[index]), roster);
}

test('Native quorum uses world-recorded signatures only, without modifying institution rules', () => {
  const { state, roster } = proposalSociety();
  const first = inspect(state, roster);
  assert.equal(first.receipt.executed, true);
  assert.equal(first.receipt.fullTopologyExecuted, false);
  assert.equal(first.receipt.evaluated[0].quorum.participatingMembers, 1);
  assert.equal(first.receipt.evaluated[0].quorum.abstentions, 0);
  assert.equal(first.context.socialTopology.proposalQuorums[0].quorumReached, false);
  assert.equal(state.institutions.length, 0);
  perform(state, roster[1], { choice: 'join:p1' });
  const second = inspect(state, roster);
  assert.equal(second.context.socialTopology.proposalQuorums[0].additionalSupportNeeded, 1);
  perform(state, roster[2], { choice: 'join:p1' });
  const third = inspect(state, roster);
  assert.equal(third.context.socialTopology.proposalQuorums[0].quorumReached, true);
  assert.equal(third.receipt.evaluated[0].quorum.participatingMembers, 3);
  assert.deepEqual(state.institutions, ['p1']);
});

test('A resident outside the proposal location has no simulated private knowledge', () => {
  const { state, roster } = proposalSociety();
  const result = inspect(state, roster, 4);
  assert.equal(result.receipt.executed, false);
  assert.equal(result.receipt.reason, 'no-visible-proposal');
  assert.deepEqual(result.context, {});
});

test('Unregistered or duplicate signers fail closed rather than inventing participants', () => {
  const { state, roster } = proposalSociety();
  state.claims[0].signers.push('fake');
  const result = inspect(state, roster);
  assert.equal(result.receipt.executed, false);
  assert.equal(result.receipt.evaluated[0].status, 'invalid-signature-evidence');
  assert.deepEqual(result.context.socialTopology.proposalQuorums, []);
  assert.equal(inspect(state, ['a1', 'a1']).receipt.reason, 'registered-roster-unavailable');
});
