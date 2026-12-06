'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const f = require('./helpers/relationContractFixture.cjs');
const base = require('./helpers/agentRelationFixture.cjs');

function produce(root, numbers) {
  const file = path.join(root, `result-${numbers.at(-1)}.json`);
  execFileSync(process.execPath, [path.join(__dirname, 'helpers/relationContractProducer.cjs'), file, JSON.stringify(numbers)], { windowsHide: true });
  return f.artifact(fs.readFileSync(file, 'utf8'));
}
async function withHttp(task) {
  const context = await base.create();
  let server;
  try {
    await f.seedKeys(context.db);
    server = await f.server();
    await task({ ...context, server });
  } finally { await server?.close(); await context.close(); }
}
async function okAction(server, input) {
  const response = await f.httpAction(server, input);
  assert.equal(response.status, 200, JSON.stringify(response));
  return response.body;
}

test('HTTP request, real producer, failed acceptance, correction, byte retrieval, acceptance and closure', () => withHttp(async ({ db, server }) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-contract-producer-'));
  const created = await f.httpRequest(server, { body: f.request() });
  assert.equal(created.status, 200, JSON.stringify(created));
  const inbox = await f.httpRequest(server, { path: '', method: 'GET', key: f.supplier.keyId });
  assert.deepEqual(inbox.body.contracts.map(row => row.id), ['sum-contract']);
  await okAction(server, { action: 'start', version: 0 });
  const wrong = produce(root, [7, 14, 20]);
  await okAction(server, { action: 'deliver', version: 1, command: { artifact: wrong } });
  const downloaded = await f.httpRequest(server, { path: '/sum-contract/artifacts/1', method: 'GET' });
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.body.toString(), wrong.content);
  assert.equal(downloaded.artifactHash, f.sha256(downloaded.body));
  assert.equal(JSON.parse(downloaded.body).sum, 41);
  const acceptance = await f.httpAction(server, { action: 'accept', version: 2, key: f.client.keyId,
    command: { deliveryRevision: 1, artifactHash: wrong.sha256 } });
  assert.equal(acceptance.status, 409);
  assert.equal(acceptance.body.error.code, 'RELATION_CONTRACT_ACCEPTANCE_FAILED');
  const correction = await okAction(server, { action: 'request_correction', version: 2, key: f.client.keyId,
    command: { deliveryRevision: 1, artifactHash: wrong.sha256, reason: 'The delivered sum is 41; include the input value 21.' } });
  assert.equal(correction.contract.state, 'correction_requested');
  const supplierView = await f.httpRequest(server, { path: '/sum-contract', method: 'GET', key: f.supplier.keyId });
  assert.match(supplierView.body.history.at(-1).receipt.details.reason, /input value 21/);
  const corrected = produce(root, [7, 14, 21]);
  await okAction(server, { action: 'deliver', version: 3, command: { artifact: corrected } });
  const latest = await f.httpRequest(server, { path: '/sum-contract/artifacts/2', method: 'GET' });
  assert.equal(latest.body.toString(), f.expectedContent);
  await okAction(server, { action: 'accept', version: 4, key: f.client.keyId,
    command: { deliveryRevision: 2, artifactHash: latest.artifactHash } });
  const closed = await okAction(server, { action: 'close', version: 5, key: f.client.keyId });
  assert.equal(closed.contract.state, 'closed');
  assert.equal(closed.contract.acceptedHash, f.sha256(f.expectedContent));
  const replay = await okAction(server, { action: 'close', version: 5, key: f.client.keyId });
  assert.equal(replay.replayed, true);
  assert.equal(replay.receipt.receiptHash, closed.receipt.receiptHash);
  assert.equal((await db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 2);
  assert.equal((await db.get('SELECT count(*) n FROM relation_contract_events')).n, 7);
  const history = (await f.httpRequest(server, { path: '/sum-contract', method: 'GET' })).body.history;
  assert.deepEqual(history.map(item => item.receipt.action), ['request', 'start', 'deliver', 'request_correction', 'deliver', 'accept', 'close']);
  assert.equal((await db.get('SELECT count(*) n FROM signal_deliveries')).n, 0);
}));

test('HTTP credentials, participant roles and tenant isolation cannot be replaced by body claims', () => withHttp(async ({ db, server }) => {
  assert.equal((await f.httpRequest(server, { body: f.request(), key: 'invalid-key' })).status, 401);
  assert.equal((await f.httpRequest(server, { body: f.request() })).status, 200);
  assert.equal((await f.httpRequest(server, { path: '/sum-contract', method: 'GET', key: f.stranger.keyId })).status, 403);
  assert.deepEqual((await f.httpRequest(server, { path: '', method: 'GET', key: f.stranger.keyId })).body.contracts, []);
  assert.equal((await f.httpRequest(server, { path: '/sum-contract', method: 'GET', projectId: 'other-project' })).status, 403);
  assert.equal((await f.httpAction(server, { action: 'start', version: 0, key: f.client.keyId })).status, 403);
  const forged = await f.httpAction(server, { action: 'start', version: 0, key: f.stranger.keyId,
    command: { principal: f.supplier, validated: true } });
  assert.equal(forged.status, 400);
  await okAction(server, { action: 'start', version: 0 });
  await okAction(server, { action: 'deliver', version: 1, command: { artifact: f.artifact() } });
  const unauthorized = await f.httpAction(server, { action: 'accept', version: 2,
    command: { deliveryRevision: 1, artifactHash: f.artifact().sha256 } });
  assert.equal(unauthorized.status, 403);
  assert.equal((await f.httpRequest(server, { path: '/sum-contract/artifacts/1', method: 'GET', key: f.stranger.keyId })).status, 403);
  assert.equal((await db.get('SELECT state FROM relation_contracts')).state, 'delivered');
}));

test('HTTP rejects work after project archival and after withdrawal of the write permission', () => withHttp(async ({ db, server }) => {
  assert.equal((await f.httpRequest(server, { body: f.request() })).status, 200);
  await db.run("UPDATE access_keys SET permissions='[\"read\"]' WHERE id=?", f.supplier.keyId);
  assert.equal((await f.httpAction(server, { action: 'start', version: 0 })).status, 403);
  await db.run("UPDATE access_keys SET permissions='[\"read\",\"workspace:write\"]' WHERE id=?", f.supplier.keyId);
  await db.run("UPDATE projects SET status='archived' WHERE id=?", f.scope.projectId);
  assert.equal((await f.httpAction(server, { action: 'start', version: 0 })).status, 409);
  assert.equal((await f.httpRequest(server, { path: '/sum-contract', method: 'GET' })).status, 200);
}));
