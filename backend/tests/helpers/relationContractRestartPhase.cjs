'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const database = require('../../src/db');
const base = require('./agentRelationFixture.cjs');
const f = require('./relationContractFixture.cjs');

function produce(folder, values) {
  const file = path.join(folder, `production-${values.at(-1)}.json`);
  execFileSync(process.execPath, [path.join(__dirname, 'relationContractProducer.cjs'), file, JSON.stringify(values)], { windowsHide: true });
  return f.artifact(fs.readFileSync(file, 'utf8'));
}
async function action(server, input) {
  const response = await f.httpAction(server, input);
  assert.equal(response.status, 200, JSON.stringify(response));
  return response.body;
}
async function seed({ server, db, folder }) {
  await f.seedKeys(db);
  const created = await f.httpRequest(server, { body: f.request({ validUntil: Date.now() + 1_200_000 }) });
  assert.equal(created.status, 200, JSON.stringify(created));
  await action(server, { action: 'start', version: 0 });
  await action(server, { action: 'deliver', version: 1, command: { artifact: produce(folder, [7, 14, 20]) } });
  assert.equal((await db.get('SELECT state FROM relation_contracts')).state, 'delivered');
}
async function correct({ server, folder }) {
  const bytes = await f.httpRequest(server, { path: '/sum-contract/artifacts/1', method: 'GET' });
  assert.equal(JSON.parse(bytes.body).sum, 41);
  const denied = await f.httpAction(server, { action: 'accept', version: 2, key: f.client.keyId,
    command: { deliveryRevision: 1, artifactHash: bytes.artifactHash } });
  assert.equal(denied.status, 409);
  await action(server, { action: 'request_correction', version: 2, key: f.client.keyId,
    command: { deliveryRevision: 1, artifactHash: bytes.artifactHash, reason: 'Include the original value 21.' } });
  const feedback = await f.httpRequest(server, { path: '/sum-contract', method: 'GET', key: f.supplier.keyId });
  assert.match(feedback.body.history.at(-1).receipt.details.reason, /21/);
  await action(server, { action: 'deliver', version: 3, command: { artifact: produce(folder, [7, 14, 21]) } });
}
async function finish({ server }) {
  const bytes = await f.httpRequest(server, { path: '/sum-contract/artifacts/2', method: 'GET' });
  assert.equal(bytes.body.toString(), f.expectedContent);
  assert.equal(bytes.artifactHash, f.sha256(bytes.body));
  await action(server, { action: 'accept', version: 4, key: f.client.keyId,
    command: { deliveryRevision: 2, artifactHash: bytes.artifactHash } });
  const closed = await action(server, { action: 'close', version: 5, key: f.client.keyId });
  assert.equal(closed.contract.state, 'closed');
}
async function replay({ server, db }) {
  const view = await f.httpRequest(server, { path: '/sum-contract', method: 'GET' });
  assert.equal(view.body.contract.state, 'closed');
  assert.equal(view.body.history.length, 7);
  const old = await action(server, { action: 'deliver', version: 3, command: { artifact: f.artifact() } });
  assert.equal(old.replayed, true);
  assert.equal(old.contract.version, 4);
  assert.equal((await action(server, { action: 'close', version: 5, key: f.client.keyId })).replayed, true);
  const forbidden = await f.httpAction(server, { action: 'deliver', version: 6, command: { artifact: f.artifact() } });
  assert.equal(forbidden.status, 409);
  assert.equal((await db.get('SELECT count(*) n FROM relation_contract_deliveries')).n, 2);
  assert.equal((await db.get('SELECT count(*) n FROM relation_contract_events')).n, 7);
  const oldBytes = await f.httpRequest(server, { path: '/sum-contract/artifacts/1', method: 'GET' });
  assert.equal(JSON.parse(oldBytes.body).sum, 41);
}
async function main() {
  const [phase, filename] = process.argv.slice(2);
  const context = phase === 'seed' ? await base.create(filename) : null;
  const db = context?.db || await database.getDatabase(filename);
  let server;
  try {
    server = await f.server();
    await ({ seed, correct, finish, replay })[phase]({ db, server, folder: path.dirname(filename) });
    console.log(`Client supplier process ${phase}: PASS`);
  } finally { await server?.close(); await base.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
