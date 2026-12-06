'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('./helpers/relationContractFixture.cjs');
const service = require('../src/services/relationContracts/service');
const relations = require('../src/services/crossAgentRelationalService');
const lifecycle = require('../src/services/relationLifecycleService');

async function fixture(task) {
  const ctx = await f.create();
  try { await task(ctx); } finally { await ctx.close(); }
}
function read(db, principal = f.client) { return service.readContract({ db, scope: f.scope, id: 'sum-contract', principal }); }

test('request creates only proposed reciprocal client/supplier edges and retries exactly', () => fixture(async ctx => {
  const retry = await service.createRequest({ db: ctx.db, scope: f.scope, principal: f.client, request: ctx.terms });
  assert.equal(retry.replayed, true);
  assert.equal(retry.receipt.receiptHash, ctx.created.receipt.receiptHash);
  for (const id of Object.values(ctx.created.contract.relations)) {
    assert.equal((await relations.getRelation({ db: ctx.db, id })).metadata.state, 'proposed');
  }
  assert.equal((await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' })).length, 0);
  await f.started(ctx);
  assert.equal((await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' })).length, 2);
}));

test('supplier may decline a request without delivery or client acceptance', () => fixture(async ({ db }) => {
  const result = await f.act(db, { action: 'decline', version: 0, command: { reason: 'Insufficient capacity' } });
  assert.equal(result.contract.state, 'rejected');
  assert.equal(result.receipt.details.reason, 'Insufficient capacity');
  assert.equal((await db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 0);
  assert.equal((await relations.listActiveRelations({ db, ...f.scope, agentId: 'a' })).length, 0);
  await assert.rejects(f.act(db, { action: 'start', version: 1 }), /STATE_CONFLICT/);
}));

test('delivery alone cannot accept or close the contract; exact artifact acceptance is explicit', () => fixture(async ctx => {
  await f.delivered(ctx);
  assert.equal((await read(ctx.db)).contract.acceptedHash, null);
  await assert.rejects(f.act(ctx.db, { action: 'close', version: 2, principal: f.client }), /STATE_CONFLICT/);
  await assert.rejects(f.act(ctx.db, { action: 'accept', version: 2, command: {
    deliveryRevision: 1, artifactHash: f.artifact().sha256 } }), /ROLE_FORBIDDEN/);
  const accepted = await f.act(ctx.db, { action: 'accept', version: 2, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.artifact().sha256 } });
  assert.equal(accepted.contract.state, 'accepted');
  const closed = await f.act(ctx.db, { action: 'close', version: 3, principal: f.client });
  assert.equal(closed.contract.state, 'closed');
  assert.equal(closed.contract.acceptedHash, f.artifact().sha256);
  assert.equal((await read(ctx.db)).history.length, 5);
}));

test('a rejected artifact is corrected in a new immutable revision, with actionable feedback', () => fixture(async ctx => {
  const wrong = '{"sum":41,"count":3}\n';
  await f.delivered(ctx, wrong);
  await assert.rejects(f.act(ctx.db, { action: 'accept', version: 2, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.sha256(wrong) } }), /ACCEPTANCE_FAILED/);
  await f.act(ctx.db, { action: 'request_correction', version: 2, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.sha256(wrong), reason: 'The sum must be 42.' } });
  const feedback = (await read(ctx.db, f.supplier)).history.at(-1).receipt.details;
  assert.equal(feedback.reason, 'The sum must be 42.');
  await f.act(ctx.db, { action: 'deliver', version: 3, command: { artifact: f.artifact() } });
  await assert.rejects(f.act(ctx.db, { action: 'accept', version: 4, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.sha256(wrong) } }), /DELIVERY_REVISION_CONFLICT/);
  await f.act(ctx.db, { action: 'accept', version: 4, principal: f.client,
    command: { deliveryRevision: 2, artifactHash: f.artifact().sha256 } });
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 2);
  await assert.rejects(ctx.db.run('UPDATE relation_contract_deliveries SET artifact_hash=?', f.artifact().sha256), /IMMUTABLE/);
  await assert.rejects(ctx.db.run('DELETE FROM relation_contract_events'), /IMMUTABLE/);
}));

test('strangers, role reversal and a forged principal binding cannot mutate the contract', () => fixture(async ctx => {
  await assert.rejects(f.act(ctx.db, { action: 'start', version: 0, principal: f.client }), /ROLE_FORBIDDEN/);
  await assert.rejects(f.act(ctx.db, { action: 'start', version: 0, principal: f.stranger }), /PARTY_FORBIDDEN/);
  await assert.rejects(f.act(ctx.db, { action: 'start', version: 0,
    principal: { ...f.supplier, username: 'c' } }), /AGENT_FORBIDDEN/);
  await assert.rejects(read(ctx.db, f.stranger), /PARTY_FORBIDDEN/);
  assert.equal((await read(ctx.db)).contract.version, 0);
}));

test('a different tenant cannot read or operate an existing contract', () => fixture(async ctx => {
  await assert.rejects(service.readContract({ db: ctx.db, scope: { ...f.scope, projectId: 'other' },
    id: 'sum-contract', principal: f.client }), /NOT_FOUND/);
  await assert.rejects(service.createRequest({ db: ctx.db, scope: { ...f.scope, projectId: 'other' },
    principal: f.client, request: ctx.terms }), /AGENT_UNAVAILABLE/);
}));

test('concurrent duplicate deliveries produce one revision and one receipt', () => fixture(async ctx => {
  await f.started(ctx);
  const input = { action: 'deliver', version: 1, command: { artifact: f.artifact() } };
  const results = await Promise.all([f.act(ctx.db, input), f.act(ctx.db, input)]);
  assert.equal(results[0].replayed, false);
  assert.equal(results[1].replayed, true);
  assert.equal(results[0].receipt.receiptHash, results[1].receipt.receiptHash);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 1);
}));

test('competing accept/correction decisions serialize with version fencing', () => fixture(async ctx => {
  await f.delivered(ctx);
  const common = { version: 2, principal: f.client, command: {
    deliveryRevision: 1, artifactHash: f.artifact().sha256 } };
  const results = await Promise.allSettled([
    f.act(ctx.db, { ...common, action: 'accept' }),
    f.act(ctx.db, { ...common, action: 'request_correction', command: { ...common.command, reason: 'Change format.' } })
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.match(results.find(result => result.status === 'rejected').reason.message, /VERSION_CONFLICT/);
}));

test('operation IDs cannot be reused with substituted content or another contract', () => fixture(async ctx => {
  await f.delivered(ctx);
  await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1,
    command: { artifact: f.artifact('{"sum":0}\n') } }), /OPERATION_CONFLICT/);
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.client,
    request: { ...ctx.terms, id: 'other' } }), /OPERATION_CONFLICT/);
}));

test('claimed hashes, invalid JSON and excessive artifacts are rejected before persistence', () => fixture(async ctx => {
  await f.started(ctx);
  const variants = [
    { ...f.artifact(), sha256: '0'.repeat(64) }, f.artifact('not json'),
    { ...f.artifact(), content: 'x'.repeat(65537) }
  ];
  for (const artifact of variants) {
    await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1, command: { artifact } }), /ARTIFACT_/);
  }
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 0);
}));

test('pair creation and request receipt roll back if the second relation fails', () => fixture(async ctx => {
  await ctx.db.exec(`CREATE TRIGGER contract_pair_failure BEFORE INSERT ON agent_relations
    WHEN NEW.relation_type='supplier' BEGIN SELECT RAISE(ABORT,'pair_failure'); END`);
  const before = (await ctx.db.get('SELECT count(*) n FROM agent_relations')).n;
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.client,
    request: f.request({ id: 'other', operationId: 'request-other' }) }), /pair_failure/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM agent_relations')).n, before);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contracts')).n, 1);
}));

test('failed receipt insertion rolls back delivery and permits an exact retry', () => fixture(async ctx => {
  await f.started(ctx);
  await ctx.db.exec(`CREATE TRIGGER contract_event_failure BEFORE INSERT ON relation_contract_events
    WHEN NEW.action='deliver' BEGIN SELECT RAISE(ABORT,'receipt_failure'); END`);
  const input = { action: 'deliver', version: 1, command: { artifact: f.artifact() } };
  await assert.rejects(f.act(ctx.db, input), /receipt_failure/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 0);
  assert.equal((await read(ctx.db)).contract.version, 1);
  await ctx.db.exec('DROP TRIGGER contract_event_failure');
  assert.equal((await f.act(ctx.db, input)).contract.state, 'delivered');
}));

test('closure and retirement of both edges roll back atomically', () => fixture(async ctx => {
  await f.accepted(ctx);
  await ctx.db.exec(`CREATE TRIGGER contract_close_failure BEFORE UPDATE ON agent_relations
    WHEN OLD.relation_type='supplier' BEGIN SELECT RAISE(ABORT,'close_failure'); END`);
  await assert.rejects(f.act(ctx.db, { action: 'close', version: 3, principal: f.client }), /close_failure/);
  assert.equal((await read(ctx.db)).contract.state, 'accepted');
  assert.equal((await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' })).length, 2);
  await ctx.db.exec('DROP TRIGGER contract_close_failure');
  assert.equal((await f.act(ctx.db, { action: 'close', version: 3, principal: f.client })).contract.state, 'closed');
}));

for (const type of ['client', 'supplier']) {
  test(`independent ${type} revocation blocks delivery without removing history`, () => fixture(async ctx => {
    await f.started(ctx);
    await lifecycle.transitionRelation({ db: ctx.db, ...f.scope, id: ctx.created.contract.relations[type],
      actorId: type === 'client' ? 'a' : 'b', event: 'revoke', expectedVersion: 1 });
    await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1, command: { artifact: f.artifact() } }), /RELATION_UNAVAILABLE/);
    const cancelled = await f.act(ctx.db, { action: 'cancel', version: 1, principal: f.client,
      command: { reason: 'Relation revoked.' } });
    assert.equal(cancelled.contract.state, 'cancelled');
    assert.equal((await read(ctx.db)).history.length, 3);
  }));
}

test('expired work cannot deliver; explicit expiry persists a terminal receipt', t => fixture(async ctx => {
  await f.started(ctx);
  t.mock.method(Date, 'now', () => ctx.terms.validUntil + 1);
  await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1, command: { artifact: f.artifact() } }), /EXPIRED/);
  const expired = await f.act(ctx.db, { action: 'expire', version: 1 });
  assert.equal(expired.contract.state, 'expired');
  assert.equal((await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' })).length, 0);
}));

test('closing accepted work after its deadline preserves the already bound acceptance', t => fixture(async ctx => {
  await f.accepted(ctx);
  t.mock.method(Date, 'now', () => ctx.terms.validUntil + 1);
  assert.equal((await f.act(ctx.db, { action: 'close', version: 3, principal: f.client })).contract.state, 'closed');
}));

test('client_review records an attributed decision without minting a verifier result', () => fixture(async ctx => {
  const other = f.request({ id: 'review', operationId: 'review-request', acceptance: { kind: 'client_review' } });
  await service.createRequest({ db: ctx.db, scope: f.scope, principal: f.client, request: other });
  await f.act(ctx.db, { id: 'review', action: 'start', version: 0 });
  await f.act(ctx.db, { id: 'review', action: 'deliver', version: 1, command: { artifact: f.artifact() } });
  const accepted = await f.act(ctx.db, { id: 'review', action: 'accept', version: 2, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.artifact().sha256 } });
  assert.equal(accepted.contract.request.acceptance.kind, 'client_review');
  assert.equal(accepted.receipt.actorId, f.client.keyId);
  assert.equal(accepted.receipt.verified, undefined);
}));

test('tampered scalar projections fail closed instead of accepting after a changed deadline', () => fixture(async ctx => {
  await ctx.db.run('UPDATE relation_contracts SET deadline_ms=deadline_ms+10000');
  await assert.rejects(read(ctx.db), /TERMS_INTEGRITY/);
}));

test('labels never replace base write permission or create a contract by themselves', () => fixture(async ctx => {
  await ctx.edge({ id: 'unadmitted-client', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'client' });
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope,
    principal: { ...f.client, permissions: ['read'] }, request: f.request({ id: 'other', operationId: 'other-request' }) }), /WRITE_FORBIDDEN/);
  await assert.rejects(f.act(ctx.db, { id: 'missing', action: 'start', version: 0 }), /NOT_FOUND/);
}));

test('closing a contract retires only its own edges', () => fixture(async ctx => {
  await ctx.edge({ id: 'other-supplier', sourceAgentId: 'b', targetAgentId: 'a', relationType: 'supplier' });
  await f.accepted(ctx);
  await f.act(ctx.db, { action: 'close', version: 3, principal: f.client });
  const active = await relations.listActiveRelations({ db: ctx.db, ...f.scope, agentId: 'a' });
  assert.deepEqual(active.map(edge => edge.id), ['other-supplier']);
}));

test('the agreed delivery budget cannot be exceeded through correction', () => fixture(async ctx => {
  await service.createRequest({ db: ctx.db, scope: f.scope, principal: f.client,
    request: f.request({ id: 'bounded', operationId: 'bounded-request', maxDeliveries: 1 }) });
  await f.act(ctx.db, { id: 'bounded', action: 'start', version: 0 });
  await f.act(ctx.db, { id: 'bounded', action: 'deliver', version: 1, command: { artifact: f.artifact('{"sum":0}') } });
  await assert.rejects(f.act(ctx.db, { id: 'bounded', action: 'request_correction', version: 2, principal: f.client,
    command: { deliveryRevision: 1, artifactHash: f.sha256('{"sum":0}'), reason: 'Another attempt.' } }), /DELIVERY_LIMIT/);
  const cancelled = await f.act(ctx.db, { id: 'bounded', action: 'cancel', version: 2,
    principal: f.client, command: { reason: 'Delivery budget exhausted.' } });
  assert.equal(cancelled.contract.state, 'cancelled');
}));

test('expiry between the artifact write and the admission receipt rolls the whole delivery back', t => fixture(async ctx => {
  await f.started(ctx);
  const initial = Date.now();
  let expired = false;
  t.mock.method(Date, 'now', () => expired ? ctx.terms.validUntil + 1 : initial);
  const original = ctx.db.run.bind(ctx.db);
  t.mock.method(ctx.db, 'run', async (sql, ...args) => {
    const result = await original(sql, ...args);
    if (sql.includes('INSERT INTO relation_contract_deliveries')) expired = true;
    return result;
  });
  await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1, command: { artifact: f.artifact() } }), /EXPIRED/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 0);
  assert.equal((await read(ctx.db)).contract.version, 1);
}));

test('expiry between receipt persistence and transaction commit rolls the admission back', t => fixture(async ctx => {
  await f.started(ctx);
  const initial = Date.now();
  let expired = false;
  t.mock.method(Date, 'now', () => expired ? ctx.terms.validUntil + 1 : initial);
  const original = ctx.db.run.bind(ctx.db);
  t.mock.method(ctx.db, 'run', async (sql, ...args) => {
    const result = await original(sql, ...args);
    if (sql.includes('UPDATE relation_contracts SET state=')) expired = true;
    return result;
  });
  await assert.rejects(f.act(ctx.db, { action: 'deliver', version: 1, command: { artifact: f.artifact() } }), /EXPIRED/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 0);
  assert.equal((await read(ctx.db)).contract.version, 1);
}));
