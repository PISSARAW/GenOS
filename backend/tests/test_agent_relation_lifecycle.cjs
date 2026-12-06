'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const relations = require('../src/services/crossAgentRelationalService');
const profiles = require('../src/services/communication/relationshipCommunicationProfileService');
const breeding = require('../src/services/breedingRelationshipService');
const neighbors = require('../src/services/socialNeighborService');
const { transitionRelation } = require('../src/services/relationLifecycleService');

let world;
test.beforeEach(async () => { world = await fixture.create(); });
test.afterEach(async () => world.close());

test('inactive and not-yet-valid partners are historical, never operational candidates', async () => {
  const metadata = [
    { state: 'revoked' }, { state: 'suspended' }, { state: 'proposed' },
    { validUntil: 1 }, { validFrom: Date.now() + 60000 }
  ];
  for (const [index, properties] of metadata.entries()) {
    await world.edge({ id: `inactive-${index}`, sourceAgentId: 'a', targetAgentId: 'b',
      relationType: 'partner', metadata: properties });
  }
  assert.equal((await relations.listRelations({ db: world.db, ...world.scope, agentId: 'a' })).length, 5);
  const profile = await profiles.deriveProfile({ db: world.db, ...world.scope, fromAgentId: 'a', toAgentId: 'b' });
  assert.deepEqual(profile.relationTypes, []);
  await assert.rejects(breeding.selectPartner(world.db,
    { parentA: 'a', workspaceId: 'relations', scope: world.scope }), { code: 'BREEDING_PARTNER_NOT_FOUND' });
  await assert.rejects(breeding.assertCompatible(world.db,
    { parentA: 'a', parentB: 'b', scope: world.scope, requirePartnerRelation: true }),
  { code: 'BREEDING_PARTNER_RELATION_REQUIRED' });
});

test('spatial reconciliation preserves revocation, expiry, evidence and scalar projections', async () => {
  await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
  const edges = await relations.listRelations({ db: world.db, ...world.scope, agentId: 'a' });
  const edge = edges.find(item => item.targetAgentId === 'b');
  const metadata = { ...edge.metadata, state: 'revoked', validUntil: 1,
    trustByDomain: { code: 0.9 }, learningEvidence: { code: ['receipt'] } };
  await world.db.run('UPDATE agent_relations SET metadata_json=? WHERE id=?', JSON.stringify(metadata), edge.id);
  await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
  const after = await relations.getRelation({ db: world.db, id: edge.id });
  assert.equal(after.metadata.state, 'revoked');
  assert.equal(after.metadata.validUntil, 1);
  assert.deepEqual(after.metadata.trustByDomain, { code: 0.9 });
  assert.deepEqual(after.metadata.learningEvidence, { code: ['receipt'] });
  const row = await world.db.get('SELECT disclosure_level FROM agent_relations WHERE id=?', edge.id);
  assert.equal(row.disclosure_level, after.metadata.disclosureLevel);
});

test('invalid lifecycle metadata is rejected before persistence', async () => {
  for (const metadata of [{ state: 'unknown' }, { validFrom: -1 }, { validUntil: 'tomorrow' },
    { validFrom: 20, validUntil: 10 }, { version: -1 }]) {
    await assert.rejects(world.edge({ sourceAgentId: 'a', targetAgentId: 'b',
      relationType: 'partner', metadata }), { code: 'RELATION_METADATA_INVALID' });
  }
});

test('revoked social edges cannot transmit provenance even when the source is requested', async () => {
  await world.edge({ sourceAgentId: 'a', targetAgentId: 'b', relationType: 'friend', metadata: { state: 'revoked' } });
  await assert.rejects(require('../src/services/socialKnowledgePropagationService').transmitEvidence({
    db: world.db, ...world.scope, senderAgentId: 'a', recipientAgentId: 'b', sourceRef: 'source' }),
  { code: 'SOCIAL_ROUTE_FORBIDDEN' });
});

test('persistent lifecycle verifies runtime control and rejects stale concurrent writers', async () => {
  await world.edge({ id: 'managed', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'partner' });
  const input = { db: world.db, ...world.scope, id: 'managed', actorId: 'a', expectedVersion: 0 };
  await assert.rejects(transitionRelation({ ...input, actorId: 'b', event: 'revoke' }),
    { code: 'AGENT_CONTROL_FORBIDDEN' });
  const results = await Promise.allSettled([
    transitionRelation({ ...input, event: 'revoke' }), transitionRelation({ ...input, event: 'suspend' })
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const stored = await relations.getRelation({ db: world.db, id: 'managed' });
  assert.equal(stored.metadata.version, 1);
  assert.equal(stored.metadata.state, 'revoked');
  await assert.rejects(transitionRelation({ ...input, expectedVersion: 1, event: 'resume' }));
});

test('leaving and reentering a neighborhood cannot recreate a revoked edge', async () => {
  await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
  const edge = (await relations.listRelations({ db: world.db, ...world.scope, agentId: 'a' }))[0];
  await transitionRelation({ db: world.db, ...world.scope, id: edge.id,
    actorId: 'a', expectedVersion: 0, event: 'revoke' });
  await neighbors.moveAgent({ db: world.db, ...world.scope, agentId: 'b', x: 500, y: 0, radius: 11 });
  await neighbors.moveAgent({ db: world.db, ...world.scope, agentId: 'b', x: 10, y: 0, radius: 11 });
  const stored = await relations.getRelation({ db: world.db, id: edge.id });
  assert.equal(stored.metadata.state, 'revoked');
  assert.equal(stored.metadata.spatialPresent, true);
  const active = await relations.listActiveRelations({ db: world.db, ...world.scope, agentId: 'a' });
  assert.equal(active.some(item => item.id === edge.id), false);
});

test('a future relation can be revoked before activation and a foreign scope cannot transition it', async () => {
  await world.edge({ id: 'future', sourceAgentId: 'a', targetAgentId: 'b',
    relationType: 'partner', metadata: { validFrom: Date.now() + 60000 } });
  const input = { db: world.db, ...world.scope, id: 'future', actorId: 'a', expectedVersion: 0, event: 'revoke' };
  await assert.rejects(transitionRelation({ ...input, projectId: 'foreign' }), { code: 'RELATION_OPERATION_CONFLICT' });
  assert.equal((await transitionRelation(input)).metadata.state, 'revoked');
});

test('malformed legacy metadata cannot silently become an active relationship', async () => {
  await world.edge({ id: 'legacy', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'partner' });
  for (const json of ['null', '[]', '"active"']) {
    await world.db.run('UPDATE agent_relations SET metadata_json=? WHERE id=?', json, 'legacy');
    assert.deepEqual(await relations.listActiveRelations({ db: world.db, ...world.scope, agentId: 'a' }), []);
  }
});

test('communication feedback does not update revoked or expired relationship history', async () => {
  const before = await world.edge({ id: 'feedback', sourceAgentId: 'a', targetAgentId: 'b',
    relationType: 'friend', metadata: { state: 'revoked' } });
  const result = await require('../src/services/communication/communicationLearningService').learnFromOutcome({
    db: world.db, ...world.scope, senderId: 'a', receiverId: 'b', actionTaken: true });
  assert.equal(result.relation.noted, false);
  const after = await relations.getRelation({ db: world.db, id: before.id });
  assert.deepEqual(after.metadata, before.metadata);
});

test('a learned friendship survives rebuilding its independently derived spatial relationship', async () => {
  await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
  const edge = (await relations.listRelations({ db: world.db, ...world.scope, agentId: 'a' }))[0];
  for (const id of ['neighbor-proof-1', 'neighbor-proof-2', 'neighbor-proof-3']) {
    await fixture.evaluation(world.db, { id, relationId: edge.id });
  }
  await require('../src/services/relationOutcomeLearningService').recordEvaluationOutcome({
    db: world.db, ...world.scope, relationId: edge.id, evaluationRunId: 'neighbor-proof-1', domain: 'code' });
  assert.equal((await relations.getRelation({ db: world.db, id: edge.id })).relationType, 'friend');
  await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
  const pair = (await relations.listActiveRelations({ db: world.db, ...world.scope, agentId: 'a' }))
    .filter(item => item.targetAgentId === 'b');
  assert.equal(pair.filter(item => item.relationType === 'neighbor').length, 1);
  const friend = pair.find(item => item.id === edge.id);
  assert.equal(friend.relationType, 'friend');
  assert.equal(friend.metadata.trustByDomain.code, 0.8);
  assert.equal(friend.metadata.learningEvidence.code.length, 3);
});
