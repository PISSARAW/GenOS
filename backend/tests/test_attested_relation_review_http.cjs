'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const base = require('./helpers/agentRelationFixture.cjs');
const f = require('./helpers/relationReviewFixture.cjs');
const native = require('../src/services/relationReviews/native');

async function fixture(task) {
  const ctx = await base.create(); let server;
  try { await f.seedKeys(ctx.db); server = await f.server(); await task({ ...ctx, server }); }
  finally { await server?.close(); await ctx.close(); }
}
async function action(server, name, input) {
  const result = await f.httpAction(server, name, input);
  assert.equal(result.status, 200, JSON.stringify(result)); return result.body;
}
for (const type of ['verifier', 'reviewer', 'adversary', 'rival']) {
  test(`HTTP ${type}: authenticated receipt and attested native verdict remain distinct`, () => fixture(async ({ db, server }) => {
    const source = f.source(['verifier', 'reviewer'].includes(type) ? f.GOOD : f.BAD);
    const request = await f.httpRequest(server, { body: f.request({ relationType: type, source }) });
    assert.equal(request.status, 200, JSON.stringify(request));
    assert.equal(request.body.verdict, null);
    const inbox = await f.httpRequest(server, { method: 'GET', key: f.critic.keyId });
    assert.deepEqual(inbox.body.reviews.map(item => item.id), ['review']);
    const ack = await action(server, 'acknowledge', { expectedVersion: 0, sourceRevision: 1, sourceHash: source.sha256 });
    assert.equal(ack.verdict, null); assert.equal(ack.state.nativeRuns, 0);
    assert.equal((await db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
    const kind = { verifier: 'attest', reviewer: 'attest', adversary: 'challenge', rival: 'compare' }[type];
    const judged = await action(server, kind, { expectedVersion: 1, sourceRevision: 1, sourceHash: source.sha256,
      rationale: 'Check the pinned finite contract.', ...(type === 'rival' ? { alternative: f.source(f.GOOD) } : {}) });
    assert.equal(judged.verdict.payload.verdict, ['verifier', 'reviewer'].includes(type) ? 'supported' : 'refuted');
    assert.equal(native.validate(judged.verdict).hash, judged.state.verdictHash);
    assert.equal(judged.verdict.payload.binding.critic.principalId, f.critic.keyId);
    assert.equal(judged.verdict.receipt.independent, false);
    assert.ok(judged.verdict.payload.observations.every(run => run.detail.processId > 0 && run.detail.exitCode === 0));
    assert.equal((await db.get('SELECT count(*) n FROM signal_deliveries')).n, 0);
  }));
}

test('HTTP sources, offline CLI counterexample replay, correction, new verdict and closure form one durable follow-up', () => fixture(async ({ db, server }) => {
  assert.equal((await f.httpRequest(server, { body: f.request() })).status, 200);
  await action(server, 'acknowledge', { expectedVersion: 0, sourceRevision: 1, sourceHash: f.sha256(f.BAD) });
  const first = await action(server, 'attest', { expectedVersion: 1, sourceRevision: 1, sourceHash: f.sha256(f.BAD), rationale: 'Native refutation.' });
  const exported = await f.httpRequest(server, { path: '/review/counterexamples/1', method: 'GET' });
  assert.equal(exported.status, 200);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-review-offline-'));
  const file = path.join(folder, 'counterexample.json');
  fs.writeFileSync(file, JSON.stringify(exported.body));
  const output = execFileSync(process.execPath, [path.join(__dirname, '../bin/genos-review-reproduce.cjs'), file],
    { windowsHide: true, encoding: 'utf8', env: process.env });
  const independentProcess = JSON.parse(output);
  assert.equal(independentProcess.reproduced, true);
  assert.deepEqual(independentProcess.counterexample, first.verdict.payload.counterexample);
  const reproduced = await action(server, 'reproduce', { expectedVersion: 2, key: f.producer.keyId,
    sourceRevision: 1, sourceHash: f.sha256(f.BAD), verdictHash: first.state.verdictHash });
  assert.equal(reproduced.event.details.reproduced, true);
  await action(server, 'respond', { expectedVersion: 3, key: f.producer.keyId, verdictHash: first.state.verdictHash,
    decision: 'will_correct', rationale: 'The negative witness was reproduced.' });
  await action(server, 'revise', { expectedVersion: 4, key: f.producer.keyId, source: f.source(f.GOOD), rationale: 'Normalize the remainder.' });
  await action(server, 'acknowledge', { expectedVersion: 5, sourceRevision: 2, sourceHash: f.sha256(f.GOOD) });
  const corrected = await action(server, 'attest', { expectedVersion: 6, sourceRevision: 2, sourceHash: f.sha256(f.GOOD), rationale: 'All finite cases.' });
  assert.equal(corrected.verdict.payload.verdict, 'supported');
  await action(server, 'respond', { expectedVersion: 7, key: f.producer.keyId, verdictHash: corrected.state.verdictHash,
    decision: 'acknowledge', rationale: 'Bounded proof received.' });
  const closed = await action(server, 'close', { expectedVersion: 8, key: f.producer.keyId, verdictHash: corrected.state.verdictHash });
  assert.equal(closed.state.status, 'closed');
  assert.equal(closed.state.nativeRuns, 6);
  const replayed = await action(server, 'close', { expectedVersion: 8, key: f.producer.keyId, verdictHash: corrected.state.verdictHash });
  assert.equal(replayed.replayed, true);
  const oldSource = await f.httpRequest(server, { path: '/review/sources/1', method: 'GET' });
  assert.equal(oldSource.body.content, f.BAD);
  assert.equal((await db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 2);
  assert.equal((await db.get('SELECT count(*) n FROM relation_review_events')).n, 10);
  const history = await f.httpRequest(server, { path: '/review', method: 'GET' });
  assert.equal(history.body.history.at(-1).state.resolution, 'supported_acknowledged');
}));

test('HTTP authentication, scope, role and permission withdrawal prevent forged verdict admission', () => fixture(async ({ db, server }) => {
  assert.equal((await f.httpRequest(server, { body: f.request(), key: 'invalid' })).status, 401);
  assert.equal((await f.httpRequest(server, { body: f.request() })).status, 200);
  assert.equal((await f.httpRequest(server, { path: '/review', method: 'GET', key: f.stranger.keyId })).status, 403);
  assert.equal((await f.httpRequest(server, { path: '/review', method: 'GET', projectId: 'other' })).status, 403);
  assert.deepEqual((await f.httpRequest(server, { method: 'GET', key: f.stranger.keyId })).body.reviews, []);
  const forbidden = await f.httpAction(server, 'acknowledge', { expectedVersion: 0,
    sourceRevision: 1, sourceHash: f.sha256(f.BAD), key: f.producer.keyId });
  assert.equal(forbidden.status, 403);
  const injected = await f.httpAction(server, 'acknowledge', { expectedVersion: 0,
    sourceRevision: 1, sourceHash: f.sha256(f.BAD), principal: f.critic, verified: true });
  assert.equal(injected.status, 400);
  await db.run("UPDATE access_keys SET permissions='[\"read\"]' WHERE id=?", f.critic.keyId);
  assert.equal((await f.httpAction(server, 'acknowledge', { expectedVersion: 0, sourceRevision: 1, sourceHash: f.sha256(f.BAD) })).status, 403);
  assert.equal((await db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
}));
