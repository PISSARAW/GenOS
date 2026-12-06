'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('./helpers/relationReviewFixture.cjs');
const service = require('../src/services/relationReviews/service');
const native = require('../src/services/relationReviews/native');
const lifecycle = require('../src/services/relationLifecycleService');

async function fixture(task, options) {
  const ctx = await f.create(options);
  try { await task(ctx); } finally { await ctx.close(); }
}
for (const type of ['verifier', 'reviewer', 'adversary', 'rival']) {
  test(`${type}: acknowledgement carries no verdict; actual native evidence is source-bound and signed`, () => fixture(async ctx => {
    const ack = await f.acknowledged(ctx);
    assert.equal(ack.verdict, null);
    assert.equal(ack.state.nativeRuns, 0);
    assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
    const action = type === 'adversary' ? 'challenge' : type === 'rival' ? 'compare' : 'attest';
    const result = await f.act(ctx, action, { sourceRevision: 1, sourceHash: ctx.state.sourceHash,
      rationale: 'Exhaustive bounded verification.', ...(type === 'rival' ? { alternative: f.source(f.GOOD) } : {}) });
    assert.equal(result.verdict.payload.verdict, 'refuted');
    assert.equal(result.verdict.receipt.independent, false);
    assert.equal(native.validate(result.verdict).hash, result.state.verdictHash);
    assert.equal(result.verdict.payload.binding.critic.type, type);
    assert.equal(result.verdict.payload.binding.sourceHash, f.sha256(f.BAD));
    assert.ok(result.verdict.payload.observations.every(run => run.detail.processId > 0 && run.detail.exitCode === 0));
    assert.equal(result.state.nativeRuns, type === 'rival' ? 4 : 2);
    assert.equal(result.verdict.payload.counterexample.expected, 2);
    assert.equal(result.verdict.payload.counterexample.actual, -1);
    if (type === 'rival') assert.equal(result.verdict.payload.comparison.observation.verdict, 'supported');
    assert.equal(result.state.promotionAllowed, false);
  }, { request: { relationType: type } }));
}

test('follow-up, actual reproduction, corrected source and fresh acknowledgement preserve both verdicts', () => fixture(async ctx => {
  const first = await f.judged(ctx);
  const response = await f.act(ctx, 'respond', { verdictHash: first.state.verdictHash,
    decision: 'will_correct', rationale: 'Correct the negative remainder.' }); ctx.state = response.state;
  const reproduced = await f.act(ctx, 'reproduce', { sourceRevision: 1, sourceHash: f.sha256(f.BAD),
    verdictHash: first.state.verdictHash, principal: f.producer }); ctx.state = reproduced.state;
  assert.equal(reproduced.event.details.reproduced, true);
  assert.notEqual(reproduced.event.details.reproduction.payload.observations[0].detail.executionId,
    first.verdict.payload.observations[0].detail.executionId);
  const revised = await f.act(ctx, 'revise', { source: f.source(f.GOOD), rationale: 'Use Euclidean normalization.' }); ctx.state = revised.state;
  assert.equal(revised.verdict, null);
  await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 2, sourceHash: ctx.state.sourceHash, rationale: 'Premature.' }), /STATE_CONFLICT/);
  const ack = await f.act(ctx, 'acknowledge', { sourceRevision: 2, sourceHash: ctx.state.sourceHash }); ctx.state = ack.state;
  const positive = await f.act(ctx, 'attest', { sourceRevision: 2, sourceHash: ctx.state.sourceHash, rationale: 'All 264 cases checked twice.' }); ctx.state = positive.state;
  assert.equal(positive.verdict.payload.verdict, 'supported');
  assert.ok(positive.verdict.payload.observations.every(run => run.result.coverage.checkedCases === 264));
  const followed = await f.act(ctx, 'respond', { verdictHash: ctx.state.verdictHash, decision: 'acknowledge', rationale: 'Bounded result received.' }); ctx.state = followed.state;
  const closed = await f.act(ctx, 'close', { verdictHash: ctx.state.verdictHash });
  assert.equal(closed.state.resolution, 'supported_acknowledged');
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 2);
  assert.equal((await f.read(ctx)).history.at(-1).state.status, 'closed');
}));

test('a refutation cannot be closed without reproducing the exact witness', () => fixture(async ctx => {
  await f.judged(ctx);
  const followed = await f.act(ctx, 'respond', { verdictHash: ctx.state.verdictHash, decision: 'acknowledge', rationale: 'Acknowledged.' }); ctx.state = followed.state;
  await assert.rejects(f.act(ctx, 'close', { verdictHash: ctx.state.verdictHash }), /REPRODUCTION_REQUIRED/);
  const replay = await f.act(ctx, 'reproduce', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, verdictHash: ctx.state.verdictHash }); ctx.state = replay.state;
  assert.equal((await f.act(ctx, 'close', { verdictHash: ctx.state.verdictHash })).state.resolution, 'refuted_acknowledged');
}));

test('caller flags, foreign parties, self review and wrong relation actions confer no rights', () => fixture(async ctx => {
  await assert.rejects(f.act(ctx, 'acknowledge', { sourceRevision: 1, sourceHash: ctx.state?.sourceHash || f.sha256(f.BAD), verified: true }), /UNKNOWN_FIELD/);
  await assert.rejects(f.act(ctx, 'acknowledge', { sourceRevision: 1, sourceHash: f.sha256(f.BAD), principal: f.stranger }), /PARTY_FORBIDDEN/);
  await assert.rejects(f.act(ctx, 'acknowledge', { sourceRevision: 1, sourceHash: f.sha256(f.BAD), principal: f.producer }), /ROLE_FORBIDDEN/);
  await f.acknowledged(ctx);
  await assert.rejects(f.act(ctx, 'challenge', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Wrong role.' }), /ROLE_FORBIDDEN/);
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer,
    request: f.request({ id: 'self', operationId: 'self-request', criticAgentId: 'a' }) }), /INVALID_LIMIT_OR_PARTIES/);
}));

test('unknown domain, substituted hashes and executable JavaScript are refused before admission', () => fixture(async ctx => {
  for (const override of [
    { domainId: 'unbounded-all-programs' }, { source: { ...f.source(), sha256: '0'.repeat(64) } },
    { source: f.source('process.exit(0)') }
  ]) await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer,
    request: f.request({ id: 'other', operationId: 'other-request', ...override }) }), /RELATION_REVIEW_/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_reviews')).n, 1);
}));

test('source and verdict from another tenant or revision cannot be replayed as current evidence', () => fixture(async ctx => {
  await assert.rejects(service.read({ db: ctx.db, scope: { ...f.scope, projectId: 'other' }, id: 'review', principal: f.producer }), /NOT_FOUND/);
  await f.acknowledged(ctx);
  await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 2, sourceHash: ctx.state.sourceHash, rationale: 'Wrong revision.' }), /SOURCE_REVISION_CONFLICT/);
  const judged = await f.act(ctx, 'attest', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Current.' }); ctx.state = judged.state;
  await assert.rejects(f.act(ctx, 'reproduce', { sourceRevision: 1, sourceHash: f.sha256(f.GOOD), verdictHash: ctx.state.verdictHash }), /SOURCE_REVISION_CONFLICT/);
}));

test('two concurrent attestations with one operation execute and persist once', () => fixture(async ctx => {
  await f.acknowledged(ctx);
  const command = { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Duplicate.' };
  const results = await Promise.all([f.act(ctx, 'attest', command), f.act(ctx, 'attest', command)]);
  assert.equal(results[1].replayed, true);
  assert.equal(results[0].verdict.hash, results[1].verdict.hash);
  assert.equal(results[0].state.nativeRuns, 2);
  await assert.rejects(f.act(ctx, 'attest', { ...command, rationale: 'Substitution.' }), /OPERATION_CONFLICT/);
}));

test('missing signing key never produces an unsigned successful verdict', () => fixture(async ctx => {
  await f.acknowledged(ctx);
  const secret = process.env.GENOS_EPISTEMIC_RECEIPT_SECRET;
  delete process.env.GENOS_EPISTEMIC_RECEIPT_SECRET;
  try { await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Key absent.' }), /SIGNING_KEY_UNAVAILABLE/); }
  finally { process.env.GENOS_EPISTEMIC_RECEIPT_SECRET = secret; }
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
}));

test('source, verdict and journal records are immutable and altered signatures are rejected', () => fixture(async ctx => {
  const result = await f.judged(ctx);
  const forged = structuredClone(result.verdict); forged.receipt.status = 'verified';
  assert.throws(() => native.validate(forged), /ATTESTATION_INTEGRITY/);
  const signedForgery = structuredClone(result.verdict);
  signedForgery.payload.binding.sourceHash = '0'.repeat(64);
  const digest = require('../src/services/relationReviews/validation').digest;
  signedForgery.receipt.evidenceDigest = digest(signedForgery.payload);
  signedForgery.receipt.executionEvidence = [signedForgery.payload];
  signedForgery.hash = digest({ payload: signedForgery.payload, receipt: signedForgery.receipt });
  assert.throws(() => native.validate(signedForgery), /ATTESTATION_UNTRUSTED/);
  for (const table of ['relation_review_sources', 'relation_review_verdicts', 'relation_review_events']) {
    await assert.rejects(ctx.db.run(`DELETE FROM ${table}`), /IMMUTABLE/);
  }
}));

test('relation revocation blocks new proof while historical source remains readable', () => fixture(async ctx => {
  await f.acknowledged(ctx);
  await lifecycle.transitionRelation({ db: ctx.db, ...f.scope, id: ctx.state.edgeId, actorId: 'b', event: 'revoke', expectedVersion: 1 });
  await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Revoked.' }), /RELATION_UNAVAILABLE/);
  assert.equal((await service.source({ db: ctx.db, scope: f.scope, id: 'review', revision: 1, principal: f.producer })).content, f.BAD);
}));

test('deadline crossed during receipt persistence rolls proof and state back', t => fixture(async ctx => {
  await f.acknowledged(ctx);
  const initial = Date.now(); let expired = false;
  t.mock.method(Date, 'now', () => expired ? ctx.terms.validUntil + 1 : initial);
  const run = ctx.db.run.bind(ctx.db);
  t.mock.method(ctx.db, 'run', async (sql, ...args) => {
    const result = await run(sql, ...args);
    if (sql.includes('UPDATE relation_reviews SET state_json=')) expired = true;
    return result;
  });
  await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Deadline.' }), /EXPIRED/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
}));

test('receipt failure rolls native proof back and an exact retry can recover', () => fixture(async ctx => {
  await f.acknowledged(ctx);
  await ctx.db.exec(`CREATE TRIGGER review_failure BEFORE INSERT ON relation_review_events
    WHEN NEW.version=2 BEGIN SELECT RAISE(ABORT,'review_failure'); END`);
  const input = { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Retry.' };
  await assert.rejects(f.act(ctx, 'attest', input), /review_failure/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
  await ctx.db.exec('DROP TRIGGER review_failure');
  assert.equal((await f.act(ctx, 'attest', input)).verdict.payload.verdict, 'refuted');
}));

test('acknowledgement never renews expired scope or expands native execution budgets', t => fixture(async ctx => {
  t.mock.method(Date, 'now', () => ctx.terms.validUntil + 1);
  await assert.rejects(f.acknowledged(ctx), /EXPIRED/);
  assert.equal((await f.act(ctx, 'expire')).state.status, 'expired');
}));

test('rival comparison cannot exceed its admitted native run budget', () => fixture(async ctx => {
  await f.acknowledged(ctx);
  await assert.rejects(f.act(ctx, 'compare', { sourceRevision: 1, sourceHash: ctx.state.sourceHash,
    rationale: 'Bounded.', alternative: f.source(f.GOOD) }), /NATIVE_RUN_LIMIT/);
}, { request: { relationType: 'rival', maxNativeRuns: 2 } }));

test('a disputed refutation is followed through actual reproduction before acknowledgement and closure', () => fixture(async ctx => {
  await f.judged(ctx);
  ctx.state = (await f.act(ctx, 'respond', { verdictHash: ctx.state.verdictHash, decision: 'dispute', rationale: 'Please reproduce.' })).state;
  await assert.rejects(f.act(ctx, 'close', { verdictHash: ctx.state.verdictHash }), /FOLLOWUP_UNRESOLVED/);
  await assert.rejects(f.act(ctx, 'respond', { verdictHash: ctx.state.verdictHash, decision: 'acknowledge', rationale: 'No replay yet.' }), /FOLLOWUP_ALREADY_RECORDED/);
  ctx.state = (await f.act(ctx, 'reproduce', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, verdictHash: ctx.state.verdictHash })).state;
  ctx.state = (await f.act(ctx, 'respond', { verdictHash: ctx.state.verdictHash, decision: 'acknowledge', rationale: 'Witness confirmed.' })).state;
  assert.equal((await f.act(ctx, 'close', { verdictHash: ctx.state.verdictHash })).state.resolution, 'refuted_acknowledged');
}));

test('counterexample recipes reject substituted source, scope and domain', () => fixture(async ctx => {
  await f.judged(ctx);
  const recipe = await service.recipe({ db: ctx.db, scope: f.scope, id: 'review', revision: 1, principal: f.producer });
  const changedSource = structuredClone(recipe); changedSource.source.content = f.GOOD;
  await assert.rejects(native.reproduce(changedSource), /REPRODUCTION_SOURCE_MISMATCH/);
  const changedScope = structuredClone(recipe); changedScope.binding.scope.projectId = 'elsewhere';
  await assert.rejects(native.reproduce(changedScope), /REPRODUCTION_SOURCE_MISMATCH/);
  const changedDomain = structuredClone(recipe); changedDomain.domain.minimumA = -32;
  await assert.rejects(native.reproduce(changedDomain), /REPRODUCTION_DOMAIN_MISMATCH/);
}));

test('implementation drift is refused before a fresh native verdict is issued', t => fixture(async ctx => {
  await f.acknowledged(ctx);
  const module = require('../src/services/verifierImplementationManifest');
  const original = module.implementationManifest();
  t.mock.method(module, 'implementationManifest', () => ({ ...original, node: 'changed-implementation' }));
  await assert.rejects(f.act(ctx, 'attest', { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Drift.' }), /IMPLEMENTATION_CHANGED/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_review_verdicts')).n, 0);
}));

test('an adversary finding no counterexample records an inconclusive verdict rather than a refutation', () => fixture(async ctx => {
  const result = await f.judged(ctx);
  assert.equal(result.verdict.payload.verdict, 'inconclusive');
  assert.equal(result.verdict.payload.counterexample, null);
  assert.ok(result.verdict.payload.observations.every(run => run.result.coverage.complete));
}, { request: { relationType: 'adversary', source: f.source(f.GOOD) } }));

test('sources can be imported from a real contract delivery, with verified origin retained', () => fixture(async ctx => {
  const contracts = require('../src/services/relationContracts/service');
  const request = { id: 'source-contract', operationId: 'source-request', clientAgentId: 'a', supplierAgentId: 'b',
    supplierPrincipalId: f.critic.keyId, description: 'Deliver the expression bytes.',
    acceptance: { kind: 'sha256', hash: f.sha256(f.BAD) }, validUntil: ctx.terms.validUntil, maxDeliveries: 1 };
  await contracts.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer, request });
  const base = { db: ctx.db, scope: f.scope, id: 'source-contract', principal: f.critic };
  await contracts.act({ ...base, action: 'start', command: { operationId: 'source-start', expectedVersion: 0 } });
  await contracts.act({ ...base, action: 'deliver', command: { operationId: 'source-deliver', expectedVersion: 1,
    artifact: { content: f.BAD, sha256: f.sha256(f.BAD), mediaType: 'text/plain' } } });
  const result = await service.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer,
    request: f.request({ id: 'imported', operationId: 'import-source', source: { kind: 'contract_delivery',
      contractId: 'source-contract', revision: 1, sha256: f.sha256(f.BAD) } }) });
  const source = await service.source({ db: ctx.db, scope: f.scope, principal: f.critic, id: 'imported', revision: 1 });
  assert.equal(source.origin.kind, 'contract_delivery');
  assert.equal(source.origin.supplierPrincipalId, f.critic.keyId);
  assert.equal(source.sha256, result.state.sourceHash);
  assert.match(source.origin.receiptHash, /^[a-f0-9]{64}$/);
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer,
    request: f.request({ id: 'missing', operationId: 'missing-source', source: { kind: 'contract_delivery',
      contractId: 'absent', revision: 1, sha256: f.sha256(f.BAD) } }) }), /CONTRACT_SOURCE_UNAVAILABLE/);
}));

test('source insertion failure rolls the proposal and its relation back together', () => fixture(async ctx => {
  await ctx.db.exec(`CREATE TRIGGER source_failure BEFORE INSERT ON relation_review_sources
    WHEN NEW.review_id='failed' BEGIN SELECT RAISE(ABORT,'source_failure'); END`);
  const count = (await ctx.db.get('SELECT count(*) n FROM agent_relations')).n;
  await assert.rejects(service.createRequest({ db: ctx.db, scope: f.scope, principal: f.producer,
    request: f.request({ id: 'failed', operationId: 'failed-request' }) }), /source_failure/);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM agent_relations')).n, count);
  assert.equal((await ctx.db.get('SELECT count(*) n FROM relation_reviews')).n, 1);
}));
