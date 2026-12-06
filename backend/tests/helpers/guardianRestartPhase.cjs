'use strict';

const assert = require('node:assert/strict');
const f = require('./guardianFixture.cjs');
const database = require('../../src/db');

async function decision(server, pending, status) {
  const response = await f.httpRequest(server, {
    path: `/api/guardianships/requests/${pending.body.guardianship.operationId}/decision`,
    key: 'guardian-key', body: { requestHash: pending.body.guardianship.requestHash, decision: status } });
  assert.equal(response.status, 200, JSON.stringify(response));
}
async function send(server, id) {
  return f.httpRequest(server, { path: '/api/mcp/execute', body: f.toolBody(id) });
}
async function seed(db, server) {
  const approved = await send(server, 'restart-approved');
  assert.equal(approved.status, 202, JSON.stringify(approved));
  await decision(server, approved, 'approved');
  const refused = await send(server, 'restart-refused');
  await decision(server, refused, 'rejected');
  assert.equal((await send(server, 'restart-pending')).status, 202);
  assert.equal((await db.get('SELECT count(*) n FROM signal_blobs')).n, 0);
}
async function resume(db, server) {
  const approved = await send(server, 'restart-approved');
  assert.equal(approved.status, 200, JSON.stringify(approved));
  assert.equal(approved.body.published, true);
  assert.equal((await send(server, 'restart-refused')).status, 403);
  const pending = await send(server, 'restart-pending');
  assert.equal(pending.status, 202);
  await decision(server, pending, 'approved');
  assert.equal((await send(server, 'restart-pending')).body.published, true);
  const revoked = await f.httpRequest(server, { path: '/api/guardianships/tutelle/lifecycle', key: 'manager-key',
    body: { event: 'revoke', expectedVersion: 0 } });
  assert.equal(revoked.status, 200, JSON.stringify(revoked));
  assert.equal((await db.get('SELECT count(*) n FROM signal_blobs')).n, 2);
}
async function replay(db, server) {
  for (const id of ['restart-approved', 'restart-pending']) {
    assert.equal((await send(server, id)).body.published, true);
  }
  const blocked = await send(server, 'after-revocation');
  assert.equal(blocked.status, 403, JSON.stringify(blocked));
  assert.equal(blocked.body.error.code, 'GUARDIAN_POLICY_UNAVAILABLE');
  assert.equal((await db.get('SELECT count(*) n FROM signal_blobs')).n, 2);
  assert.equal((await db.get("SELECT count(*) n FROM guardian_policy_events WHERE state='revoked'")).n, 1);
}
async function main() {
  const [phase, filename] = process.argv.slice(2);
  console.log(`Starting guardian phase ${phase}`);
  const context = phase === 'seed' ? await f.create(filename) : null;
  const db = context?.db || await database.getDatabase(filename);
  let server;
  try {
    if (phase === 'seed') await f.seedKeys(db);
    server = await f.server();
    await ({ seed, resume, replay })[phase](db, server);
    console.log(`guardian process ${phase}: PASS`);
  } finally {
    await server?.close();
    await require('./agentRelationFixture.cjs').close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
