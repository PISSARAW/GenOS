'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('./helpers/guardianFixture.cjs');
const policy = require('../src/services/guardianship/policy');
const requests = require('../src/services/guardianship/requests');
const relations = require('../src/services/crossAgentRelationalService');
const lifecycle = require('../src/services/relationLifecycleService');

async function withFixture(task) {
  const context = await f.create();
  try { await task(context); } finally { await context.close(); }
}
async function noSignal(db) {
  assert.equal((await db.get('SELECT count(*) n FROM signal_blobs')).n, 0);
}

test('paired guardian/dependent installation is atomic, scoped and idempotent', () => withFixture(async ctx => {
  assert.deepEqual(await policy.installPolicy(ctx.installation), ctx.policy);
  const edges = await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' });
  assert.ok(edges.some(edge => edge.relationType === 'guardian' && edge.sourceAgentId === 'b'));
  assert.ok(edges.some(edge => edge.relationType === 'dependent' && edge.sourceAgentId === 'a'));
  await assert.rejects(policy.installPolicy({ ...ctx.installation, guardianId: 'c' }), /GUARDIAN_POLICY_CONFLICT/);
  await assert.rejects(policy.installPolicy({ ...ctx.installation, principal: f.guardian }), /GUARDIAN_POLICY_FORBIDDEN/);
  await assert.rejects(policy.installPolicy({ ...ctx.installation, id: 'other', dependentId: 'missing' }), /GUARDIAN_AGENT_UNAVAILABLE/);
}));

test('pending approval resumes the same operation, preserves ceilings and deduplicates concurrent execution', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  assert.equal(pending.status, 'awaiting_guardian');
  await noSignal(db);
  assert.equal((await db.get('SELECT count(*) n FROM rpe_execution_decisions')).n, 0);
  const accepted = await f.approve(db, pending);
  assert.equal(accepted.decidedBy, f.guardian.keyId);
  const results = await Promise.all([f.publish(db), f.publish(db)]);
  assert.equal(results[0].status, 'executed');
  assert.deepEqual(results[0], results[1]);
  assert.equal((await db.get('SELECT count(*) n FROM signal_blobs')).n, 1);
  assert.equal((await db.get('SELECT status FROM signal_deliveries')).status, 'pending');
}));

test('rejection is durable and cannot be replaced by approval', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await f.approve(db, pending, 'rejected');
  assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_APPROVAL_REJECTED');
  await assert.rejects(f.approve(db, pending), /GUARDIAN_DECISION_CONFLICT/);
  await noSignal(db);
}));

test('forged signer, hash and scope cannot decide a pending request', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  const input = { db, scope: f.scope, principal: f.principal,
    operationId: 'guarded-op', requestHash: pending.guardianship.requestHash, decision: 'approved' };
  await assert.rejects(requests.decideRequest(input), /GUARDIAN_SIGNER_FORBIDDEN/);
  await assert.rejects(requests.decideRequest({ ...input, principal: f.guardian, requestHash: 'forged' }), /GUARDIAN_REQUEST_HASH_MISMATCH/);
  await assert.rejects(requests.decideRequest({ ...input, scope: { ...f.scope, projectId: 'elsewhere' } }), /GUARDIAN_REQUEST_NOT_FOUND/);
  await noSignal(db);
}));

test('an expired approval cannot execute or be renewed under the same operation', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await f.approve(db, pending);
  await db.run('UPDATE guardian_requests SET valid_until_ms=?', Date.now() - 1);
  assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_APPROVAL_EXPIRED');
  await assert.rejects(f.approve(db, pending), /GUARDIAN_APPROVAL_EXPIRED/);
  await noSignal(db);
}));

test('suspension and resumption invalidate earlier approvals; revocation remains blocking', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await f.approve(db, pending);
  const input = { db, scope: f.scope, principal: f.principal, id: 'tutelle' };
  await policy.changePolicy({ ...input, event: 'suspend', expectedVersion: 0 });
  assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_POLICY_UNAVAILABLE');
  await policy.changePolicy({ ...input, event: 'resume', expectedVersion: 1 });
  assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_APPROVAL_STALE');
  const fresh = await f.publish(db, 'fresh');
  await f.approve(db, fresh);
  await policy.changePolicy({ ...input, event: 'revoke', expectedVersion: 2 });
  assert.equal((await f.publish(db, 'fresh')).reasonCodes[0], 'GUARDIAN_POLICY_UNAVAILABLE');
  await assert.rejects(policy.changePolicy({ ...input, event: 'resume', expectedVersion: 3 }), /GUARDIAN_POLICY_TRANSITION_INVALID/);
  await noSignal(db);
}));

for (const column of ['guardian_edge', 'dependent_edge']) {
  test(`a separately revoked ${column} blocks approval and execution`, () => withFixture(async ({ db, policy: installed }) => {
    const pending = await f.publish(db);
    await f.approve(db, pending);
    await lifecycle.transitionRelation({ db, ...f.scope, id: installed[column],
      actorId: column === 'guardian_edge' ? 'b' : 'a', event: 'revoke', expectedVersion: 0 });
    assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_RELATION_UNAVAILABLE');
    await noSignal(db);
  }));
}

test('operation hashes reject content substitution before and after approval', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  const input = { db, scope: f.scope, actorId: 'a', communication: { operationId: 'guarded-op',
    receiverId: 'c', refs: [{ ...f.refs[0], hash: 'changed' }] } };
  const publish = require('../src/services/relationalPhysiology/executionBoundary').publishGuardedReferences;
  await assert.rejects(publish(input), /RPE_OPERATION_ID_CONFLICT/);
  await f.approve(db, pending);
  await assert.rejects(publish(input), /RPE_OPERATION_ID_CONFLICT/);
  await noSignal(db);
}));

test('guardian approval never restores a revoked base grant', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await f.approve(db, pending);
  await db.run('DELETE FROM rpe_communication_grants');
  const denied = await f.publish(db);
  assert.equal(denied.status, 'denied');
  assert.ok(denied.decision.reasonCodes.includes('BASE_AUTHORIZATION_DENIED'));
  await noSignal(db);
}));

test('duplicate decisions are idempotent, competing decisions and lifecycle CAS are fenced', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  const results = await Promise.allSettled([f.approve(db, pending), f.approve(db, pending, 'rejected')]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(results.find(result => result.status === 'rejected').reason.message, /GUARDIAN_DECISION_CONFLICT/);
  const lifecycleInput = { db, scope: f.scope, id: 'tutelle', principal: f.principal, expectedVersion: 0 };
  const changed = await Promise.allSettled([policy.changePolicy({ ...lifecycleInput, event: 'suspend' }),
    policy.changePolicy({ ...lifecycleInput, event: 'revoke' })]);
  assert.equal(changed.filter(result => result.status === 'fulfilled').length, 1);
}));

test('failed signal persistence rolls back admission and permits an exact retry', () => withFixture(async ({ db }) => {
  await f.approve(db, await f.publish(db));
  await db.exec(`CREATE TRIGGER guardian_test_failure BEFORE INSERT ON signal_blobs
    BEGIN SELECT RAISE(ABORT,'signal_failure'); END`);
  await assert.rejects(f.publish(db), /signal_failure/);
  assert.equal((await db.get('SELECT count(*) n FROM rpe_execution_decisions')).n, 0);
  await noSignal(db);
  await db.exec('DROP TRIGGER guardian_test_failure');
  assert.equal((await f.publish(db)).status, 'executed');
}));

test('installation rolls back its first edge if the reciprocal edge fails', () => withFixture(async ({ db }) => {
  await db.exec(`CREATE TRIGGER guardian_pair_failure BEFORE INSERT ON agent_relations
    WHEN NEW.relation_type='dependent' BEGIN SELECT RAISE(ABORT,'dependent_failure'); END`);
  const input = f.policyInput(db, { id: 'atomic', dependentId: 'young' });
  const before = (await db.get('SELECT count(*) n FROM agent_relations')).n;
  await assert.rejects(policy.installPolicy(input), /dependent_failure/);
  assert.equal((await db.get('SELECT count(*) n FROM agent_relations')).n, before);
  assert.equal(await db.get("SELECT id FROM guardian_policies WHERE id='atomic'"), undefined);
}));

test('relation labels alone neither veto nor authorize a communication', () => withFixture(async ({ db }) => {
  await db.run('DELETE FROM guardian_policies');
  assert.equal((await f.publish(db, 'labels-only')).status, 'executed');
  await db.run('DELETE FROM rpe_communication_grants');
  assert.equal((await f.publish(db, 'labels-no-grant')).status, 'denied');
  assert.equal((await db.get('SELECT count(*) n FROM guardian_requests')).n, 0);
}));

test('policy expiry and guardian inactivity refuse before any effect', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await db.run("UPDATE agents SET status='blocked' WHERE id='b'");
  await assert.rejects(f.approve(db, pending), /GUARDIAN_AGENT_UNAVAILABLE/);
  assert.equal((await f.publish(db)).status, 'blocked');
  await db.run("UPDATE agents SET status='idle' WHERE id='b'");
  await f.approve(db, pending);
  await db.run('UPDATE guardian_policies SET valid_until_ms=?', Date.now() - 1);
  assert.equal((await f.publish(db)).reasonCodes[0], 'GUARDIAN_POLICY_UNAVAILABLE');
  await noSignal(db);
}));

test('revocation and dispatch serialize through the same transaction fence', () => withFixture(async ({ db }) => {
  const pending = await f.publish(db);
  await f.approve(db, pending);
  const revoke = policy.changePolicy({ db, scope: f.scope, id: 'tutelle', principal: f.principal,
    expectedVersion: 0, event: 'revoke' });
  const [revoked, refused] = await Promise.all([revoke, f.publish(db)]);
  assert.equal(revoked.state, 'revoked');
  assert.equal(refused.status, 'blocked');
  await noSignal(db);
}));
