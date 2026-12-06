'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const database = require('../../src/db');
const base = require('./agentRelationFixture.cjs');
const f = require('./relationReviewFixture.cjs');

async function action(server, name, input) {
  const result = await f.httpAction(server, name, input);
  assert.equal(result.status, 200, JSON.stringify(result)); return result.body;
}
async function view(server) {
  const result = await f.httpRequest(server, { method: 'GET', path: '/review' });
  assert.equal(result.status, 200, JSON.stringify(result)); return result.body;
}
function attest(server, { version, revision, content }) {
  return action(server, 'attest', { expectedVersion: version, sourceRevision: revision,
    sourceHash: f.sha256(content), rationale: 'Native postconditions across a process restart.' });
}
async function seed({ server, db, folder }) {
  await f.seedKeys(db);
  const result = await f.httpRequest(server, { body: f.request() });
  assert.equal(result.status, 200, JSON.stringify(result));
  await action(server, 'acknowledge', { expectedVersion: 0, sourceRevision: 1, sourceHash: f.sha256(f.BAD) });
  const first = await attest(server, { version: 1, revision: 1, content: f.BAD });
  assert.equal(first.verdict.payload.verdict, 'refuted');
  fs.writeFileSync(path.join(folder, 'first-proof.json'), JSON.stringify(first.verdict));
}
async function correct({ server, folder }) {
  const first = JSON.parse(fs.readFileSync(path.join(folder, 'first-proof.json'), 'utf8'));
  assert.deepEqual((await view(server)).verdict, first);
  const recipe = await f.httpRequest(server, { method: 'GET', path: '/review/counterexamples/1' });
  assert.equal(recipe.status, 200);
  assert.deepEqual(recipe.body.proof, first);
  const replayed = await attest(server, { version: 1, revision: 1, content: f.BAD });
  assert.equal(replayed.replayed, true);
  assert.deepEqual(replayed.verdict, first);
  const reproduction = await action(server, 'reproduce', { expectedVersion: 2, key: f.producer.keyId,
    sourceRevision: 1, sourceHash: f.sha256(f.BAD), verdictHash: first.hash });
  assert.equal(reproduction.event.details.reproduced, true);
  await action(server, 'respond', { expectedVersion: 3, key: f.producer.keyId, verdictHash: first.hash,
    decision: 'will_correct', rationale: 'Reproduced after restarting the server.' });
  await action(server, 'revise', { expectedVersion: 4, key: f.producer.keyId,
    source: f.source(f.GOOD), rationale: 'Normalize negative remainders.' });
}
async function finish({ server }) {
  const pending = await view(server);
  assert.equal(pending.state.revision, 2);
  assert.equal(pending.verdict, null);
  await action(server, 'acknowledge', { expectedVersion: 5, sourceRevision: 2, sourceHash: f.sha256(f.GOOD) });
  const result = await attest(server, { version: 6, revision: 2, content: f.GOOD });
  assert.equal(result.verdict.payload.verdict, 'supported');
  await action(server, 'respond', { expectedVersion: 7, key: f.producer.keyId, verdictHash: result.verdict.hash,
    decision: 'acknowledge', rationale: 'Received the bounded proof after restart.' });
  const closed = await action(server, 'close', { expectedVersion: 8, key: f.producer.keyId, verdictHash: result.verdict.hash });
  assert.equal(closed.state.resolution, 'supported_acknowledged');
}
async function replay({ server, db, folder }) {
  const first = JSON.parse(fs.readFileSync(path.join(folder, 'first-proof.json'), 'utf8'));
  const closed = await view(server);
  assert.equal(closed.state.status, 'closed');
  assert.equal(closed.history.length, 10);
  assert.equal(closed.state.nativeRuns, 6);
  assert.equal(closed.state.promotionAllowed, false);
  assert.deepEqual((await attest(server, { version: 1, revision: 1, content: f.BAD })).verdict, first);
  assert.equal((await action(server, 'close', { expectedVersion: 8, key: f.producer.keyId,
    verdictHash: closed.verdict.hash })).replayed, true);
  const old = await f.httpRequest(server, { method: 'GET', path: '/review/sources/1' });
  assert.equal(old.body.content, f.BAD);
  assert.equal((await db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 2);
  assert.equal((await db.get('SELECT count(*) n FROM relation_review_events')).n, 10);
  assert.equal((await view(server)).state.nativeRuns, 6);
}
async function main() {
  const [phase, filename] = process.argv.slice(2);
  const context = phase === 'seed' ? await base.create(filename) : null;
  const db = context?.db || await database.getDatabase(filename);
  let server;
  try {
    server = await f.server();
    await ({ seed, correct, finish, replay })[phase]({ db, server, folder: path.dirname(filename) });
    console.log(`Attested review process ${phase}: PASS`);
  } finally { await server?.close(); await base.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
