'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const learning = require('../src/services/relationOutcomeLearningService');
const relations = require('../src/services/crossAgentRelationalService');
let world;
test.beforeEach(async () => {
  world = await fixture.create();
  await world.edge({ id: 'candidate', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'colleague' });
});
test.afterEach(async () => world.close());

function learn(id, relationId = 'candidate') {
  return learning.recordEvaluationOutcome({ db: world.db, ...world.scope,
    relationId, evaluationRunId: id, domain: 'code' });
}

test('a boolean and textual oracle reference cannot establish trust', async () => {
  await fixture.evaluation(world.db, { id: 'unsigned', result: { verified: true, oracleRef: 'claimed' } });
  await assert.rejects(learn('unsigned'), { code: 'RELATION_OUTCOME_UNVERIFIED' });
  const stored = await relations.getRelation({ db: world.db, id: 'candidate' });
  assert.equal(stored.relationType, 'colleague');
  assert.equal(stored.metadata.trustByDomain, undefined);
});

test('three signed independent event roots establish a pair-specific friendship exactly once', async () => {
  for (const id of ['one', 'two', 'three']) await fixture.evaluation(world.db, { id });
  const result = await learn('one');
  assert.equal(result.friendshipPromoted, true);
  assert.equal(result.trust, 0.8);
  const again = await learn('one');
  assert.equal(again.trust, 0.8);
  assert.equal(again.outcomes.length, 3);
  await world.edge({ id: 'other-pair', sourceAgentId: 'c', targetAgentId: 'b', relationType: 'colleague' });
  await assert.rejects(learn('one', 'other-pair'), { code: 'RELATION_OUTCOME_UNVERIFIED' });
});

test('reissued receipts for a repeated event or shared source do not inflate friendship evidence', async () => {
  for (const id of ['copy-1', 'copy-2', 'copy-3']) {
    await fixture.evaluation(world.db, { id, eventId: 'same-event', sourceRoot: 'a'.repeat(64) });
  }
  const result = await learn('copy-1');
  assert.equal(result.friendshipPromoted, false);
  assert.equal(result.outcomes.length, 1);
  assert.equal(result.rejectedOutcomes.length, 2);
});

test('invalid old rows are reported without blocking a later valid update', async () => {
  await fixture.evaluation(world.db, { id: 'bad', result: { verified: false } });
  await fixture.evaluation(world.db, { id: 'good' });
  const result = await learn('good');
  assert.equal(result.outcomes.length, 1);
  assert.equal(result.rejectedOutcomes[0].id, 'bad');
  assert.equal(result.trust, 0.666667);
});

test('tampering with score, scope, relation, signature or evaluator invalidates an outcome', async () => {
  const cases = [
    { id: 'wrong-evaluator', evaluatorId: 'b' },
    { id: 'wrong-source', sourceAgentId: 'c' },
    { id: 'wrong-project', projectId: 'other' },
    { id: 'wrong-relation', relationId: 'other' }
  ];
  for (const item of cases) {
    await fixture.evaluation(world.db, item);
    await assert.rejects(learn(item.id), { code: 'RELATION_OUTCOME_UNVERIFIED' });
  }
  const result = fixture.signedResult({ ...fixture.scope, id: 'tampered', score: 1, domain: 'code',
    relationId: 'candidate', sourceAgentId: 'a', targetAgentId: 'b' });
  result.receipt.executionEvidence[0].score = 0;
  await fixture.evaluation(world.db, { id: 'tampered', result });
  await assert.rejects(learn('tampered'), { code: 'RELATION_OUTCOME_UNVERIFIED' });
});

test('subsequent verified failures revise confidence and undo a learned friendship', async () => {
  for (const id of ['success-1', 'success-2', 'success-3']) await fixture.evaluation(world.db, { id });
  await learn('success-1');
  for (const id of ['failure-1', 'failure-2', 'failure-3']) await fixture.evaluation(world.db, { id, score: 0 });
  const result = await learn('failure-1');
  assert.equal(result.trust, 0.5);
  assert.equal(result.relationType, 'colleague');
  const stored = await relations.getRelation({ db: world.db, id: 'candidate' });
  assert.equal(stored.metadata.friendship.status, 'degraded');
  assert.equal(stored.metadata.trustForDomain, 0.5);
});

test('contradictory attestations of one origin are quarantined instead of selecting the optimistic row', async () => {
  await fixture.evaluation(world.db, { id: 'claim-pass', eventId: 'event', sourceRoot: 'b'.repeat(64), score: 1 });
  await fixture.evaluation(world.db, { id: 'claim-fail', eventId: 'event', sourceRoot: 'b'.repeat(64), score: 0 });
  const result = await learn('claim-pass');
  assert.equal(result.outcomes.length, 0);
  assert.equal(result.trust, null);
  assert.equal(result.friendshipPromoted, false);
  assert.equal(result.rejectedOutcomes.every(item => item.reason === 'CONFLICTING_ORIGIN'), true);
  const stored = await relations.getRelation({ db: world.db, id: 'candidate' });
  assert.equal(stored.metadata.trustByDomain.code, undefined);
});

test('transitively shared events and roots count as one observation group', async () => {
  await fixture.evaluation(world.db, { id: 'origin-1', eventId: 'event-1', sourceRoot: 'a'.repeat(64) });
  await fixture.evaluation(world.db, { id: 'origin-2', eventId: 'event-1', sourceRoot: 'b'.repeat(64) });
  await fixture.evaluation(world.db, { id: 'origin-3', eventId: 'event-2', sourceRoot: 'b'.repeat(64) });
  const result = await learn('origin-1');
  assert.equal(result.outcomes.length, 1);
  assert.equal(result.friendshipPromoted, false);
});

test('learning a different domain preserves the friendship evidence of its established domain', async () => {
  for (const id of ['code-1', 'code-2', 'code-3']) await fixture.evaluation(world.db, { id });
  await learn('code-1');
  const prior = (await relations.getRelation({ db: world.db, id: 'candidate' })).metadata.friendship;
  await fixture.evaluation(world.db, { id: 'navigation-fail', domain: 'navigation', score: 0 });
  const result = await learning.recordEvaluationOutcome({ db: world.db, ...world.scope,
    relationId: 'candidate', evaluationRunId: 'navigation-fail', domain: 'navigation' });
  assert.equal(result.relationType, 'friend');
  const stored = await relations.getRelation({ db: world.db, id: 'candidate' });
  assert.deepEqual(stored.metadata.friendship, prior);
  assert.equal(stored.metadata.trustByDomain.code, 0.8);
  assert.equal(stored.metadata.trustByDomain.navigation, 0.333333);
});
