'use strict';

const assert = require('node:assert/strict');
const w = require('./world.cjs');

function act(world, agent, {choice, message = ''}) {
  return w.apply(world, agent.id, {decision: {choice, message}});
}

function testInitialization() {
  const a = w.initialize(42);
  const b = w.initialize(42);
  assert.equal(w.hash(a), w.hash(b));
  w.startRound(a);
  const agent = a.agents[0];
  const food = agent.food;
  assert.equal(act(a, agent, {choice: 'eat', message: 'faim'}).valid, true);
  assert.equal(agent.food, food - 1);
  assert.equal(b.agents[0].food, food);
}

function testActionValidation() {
  const world = w.initialize(42);
  const agent = world.agents[0];
  const food = agent.food;
  const record = act(world, agent, {choice: 'hack:internet', message: 'bad'});
  assert.equal(record.valid, false);
  assert.equal(agent.food, food);
  assert.equal(agent.lastAction, 'invalid');
  assert.equal(agent.memory[0].detail, record.detail);
  const invalidMessage = act(world, agent, {choice: 'eat', message: 'x'.repeat(201)});
  assert.equal(invalidMessage.valid, false);
  assert.equal(agent.food, food);
}

function testConservation() {
  const world = w.initialize(42);
  const [a, b] = world.agents;
  const total = a.food + b.food;
  assert.equal(act(world, a, {choice: 'share:' + b.id, message: 'tiens'}).valid, true);
  assert.equal(a.food + b.food, total);
  assert(b.trust[a.id] > 0);
  act(world, a, {choice: 'move:place'});
  act(world, a, {choice: 'move:ferme'});
  const stock = world.resources.ferme;
  const food = a.food;
  act(world, a, {choice: 'gather'});
  assert.equal(world.resources.ferme + a.food, stock + food);
  assert(world.resources.ferme < stock);
}

function testKnowledgeAndGovernance() {
  const world = w.initialize(42, 3);
  const [a, b, c] = world.agents;
  for (const agent of world.agents) act(world, agent, {choice: 'move:place'});
  assert.equal(act(world, a, {choice: 'explore'}).effect, 1);
  assert.equal(act(world, a, {choice: 'teach:' + b.id + ':place'}).effect, 1);
  assert.deepEqual(b.knowledge, ['place']);
  assert.equal(act(world, a, {choice: 'propose', message: 'Aider'}).effect, 0.2);
  assert.equal(act(world, b, {choice: 'join:p1'}).effect, 0);
  assert.equal(act(world, c, {choice: 'join:p1'}).effect, 1.5);
  assert.deepEqual(world.institutions, ['p1']);
  act(world, a, {choice: 'move:bibliotheque'});
  assert.equal(act(world, a, {choice: 'publish:place'}).effect, 1);
  act(world, c, {choice: 'move:bibliotheque'});
  assert.equal(act(world, c, {choice: 'study:place'}).effect, 1);
  assert.deepEqual(c.knowledge, ['place']);
}

function testShocksAndBounds() {
  const world = w.initialize(42);
  for (let i = 1; i <= 17; i++) {
    w.startRound(world);
    w.finishRound(world);
  }
  assert.deepEqual(world.events.map((e) => e.round), [9, 17]);
  assert(world.agents.every((a) => a.health >= 0 && a.hunger <= 100 && a.energy >= 0));
}

function testMetadata() {
  const world = w.initialize(42);
  const record = w.apply(world, 'a1', {
    decision: {choice: 'wait', message: ''},
    info: {concepts: ['native'], infrastructureFailure: false, tokens: 10},
  });
  assert.deepEqual(record.concepts, ['native']);
  assert.equal(record.infrastructureFailure, false);
  assert.equal(w.metrics(world).tokens, 10);
}

testInitialization();
testActionValidation();
testConservation();
testKnowledgeAndGovernance();
testShocksAndBounds();
testMetadata();
console.log('PASS deterministic initialization, separation, action validation, conservation, knowledge, governance, shocks and bounds, metadata');
