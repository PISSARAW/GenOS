'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('./helpers/guardianFixture.cjs');
const delivery = require('../src/services/signalDeliveryService');

test('authenticated HTTP guardian approval leads to one real targeted delivery and explicit transport acknowledgement', async () => {
  const context = await f.create();
  let server;
  try {
    await f.seedKeys(context.db);
    server = await f.server();
    const send = () => f.httpRequest(server, { path: '/api/mcp/execute', body: f.toolBody('http-op') });
    const pending = await send();
    assert.equal(pending.status, 202, JSON.stringify(pending));
    assert.equal(pending.body.published, false);
    const path = '/api/guardianships/requests/http-op';
    const inboxRequests = await f.httpRequest(server, { path: '/api/guardianships/requests', method: 'GET', key: 'guardian-key' });
    assert.deepEqual(inboxRequests.body.map(item => item.operationId), ['http-op']);
    const hidden = await f.httpRequest(server, { path: '/api/guardianships/requests', method: 'GET' });
    assert.deepEqual(hidden.body, []);
    const forged = await f.httpRequest(server, { path: `${path}/decision`, body: {
      decision: 'approved', requestHash: pending.body.guardianship.requestHash,
      principal: f.guardian, signerId: 'b', validated: true } });
    assert.equal(forged.status, 403);
    const read = await f.httpRequest(server, { path, method: 'GET', key: 'guardian-key' });
    assert.equal(read.status, 200);
    assert.deepEqual(read.body.request.refs, f.refs);
    const approved = await f.httpRequest(server, { path: `${path}/decision`, key: 'guardian-key',
      body: { requestHash: read.body.requestHash, decision: 'approved' } });
    assert.equal(approved.status, 200, JSON.stringify(approved));
    assert.equal(approved.body.decidedBy, 'guardian-key');
    const sent = await send();
    assert.equal(sent.status, 200, JSON.stringify(sent));
    assert.equal(sent.body.published, true);
    const signalId = sent.body.signalId;
    assert.equal((await context.db.get('SELECT status FROM signal_deliveries')).status, 'pending');
    const claim = { signalId, subscriberAgentId: 'c', owner: 'real-test-consumer', now: Date.now(), leaseMs: 30_000 };
    assert.equal(await delivery.claimPendingDelivery(context.db, claim), true);
    assert.equal(await delivery.completeClaimedDelivery(context.db, claim), true);
    const inbox = await f.httpRequest(server, { path: '/api/signals/inbox/c', method: 'GET', key: 'manager-key' });
    assert.equal(inbox.status, 200, JSON.stringify(inbox));
    const message = inbox.body.signals.find(item => item.signalId === signalId);
    assert.ok(message);
    assert.equal(message.integrity.status, 'verified');
    assert.deepEqual(message.decoded.refs, f.refs);
    assert.equal(message.decoded.requiredAck, 'semantic_ack');
    const ack = await f.httpRequest(server, { path: `/api/signals/deliveries/${signalId}/ack`, key: 'manager-key', body: { agentId: 'c' } });
    assert.equal(ack.status, 200);
    const persisted = await context.db.get('SELECT status,grounding_level FROM signal_deliveries');
    assert.equal(persisted.status, 'acked');
    assert.notEqual(persisted.grounding_level, 'semantic_ack');
    assert.equal((await send()).body.signalId, signalId);
    assert.equal((await context.db.get('SELECT count(*) n FROM signal_blobs')).n, 1);
  } finally { await server?.close(); await context.close(); }
});

test('HTTP policy authority, request confidentiality, tenant isolation and refusal fail closed', async () => {
  const context = await f.create();
  let server;
  try {
    await f.seedKeys(context.db);
    server = await f.server();
    const unauthorizedInstall = await f.httpRequest(server, { path: '/api/guardianships', body: { ...context.installation, db: undefined } });
    assert.equal(unauthorizedInstall.status, 403);
    const installed = await f.httpRequest(server, { path: '/api/guardianships', key: 'manager-key', body: {
      id: 'second', guardianId: 'b', dependentId: 'young', guardianPrincipalId: 'guardian-key',
      validUntil: Date.now() + 60_000, approvalTtlMs: 30_000 } });
    assert.equal(installed.status, 200, JSON.stringify(installed));
    const pending = await f.httpRequest(server, { path: '/api/mcp/execute', body: f.toolBody('http-denied') });
    assert.equal(pending.status, 202, JSON.stringify(pending));
    const path = '/api/guardianships/requests/http-denied';
    assert.equal((await f.httpRequest(server, { path, method: 'GET' })).status, 403);
    assert.equal((await f.httpRequest(server, { path, method: 'GET', key: 'guardian-key', projectId: 'wrong' })).status, 403);
    const rejection = await f.httpRequest(server, { path: `${path}/decision`, key: 'guardian-key', body: {
      requestHash: pending.body.guardianship.requestHash, decision: 'rejected' } });
    assert.equal(rejection.status, 200);
    const refused = await f.httpRequest(server, { path: '/api/mcp/execute', body: f.toolBody('http-denied') });
    assert.equal(refused.status, 403);
    assert.equal(refused.body.error.code, 'GUARDIAN_APPROVAL_REJECTED');
    assert.equal((await context.db.get('SELECT count(*) n FROM signal_blobs')).n, 0);
  } finally { await server?.close(); await context.close(); }
});
