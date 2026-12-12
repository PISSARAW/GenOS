'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fixture = require('./helpers/morphAuditAuthority.cjs');
const authority = require('../src/services/morphogenesis/morphogenesisProductionAuthority');

function resign(body) {
  body.transitionAuthority.signature = crypto.sign(null,
    authority.signingBytes(body.transitionAuthority.claims),
    process.env.GENOS_CLI_AUTHORITY_PRIVATE_KEY_PEM).toString('hex');
}

async function refused(body, trust) {
  const result = await fixture.adjudicate(body, trust);
  assert.notEqual(result.json?.decision, 'APPLY');
  assert.notEqual(result.json?.commitAuthorized, true);
}

async function main() {
  const ctx = await fixture.create();
  try {
    const positive = await fixture.adjudicate(ctx.body);
    assert.equal(positive.json?.decision, 'APPLY', JSON.stringify(positive));
    const corrupted = structuredClone(ctx.body);
    corrupted.transitionAuthority.signature = '00'.repeat(64);
    await refused(corrupted);
    await refused(ctx.body, '{}');
    const expired = structuredClone(ctx.body);
    expired.transitionAuthority.claims.issued_at_unix_ms = Date.now() - 60000;
    expired.transitionAuthority.claims.expires_at_unix_ms = Date.now() - 30000;
    resign(expired);
    await refused(expired);
    const future = structuredClone(ctx.body);
    future.transitionAuthority.claims.issued_at_unix_ms = Date.now() + 60000;
    future.transitionAuthority.claims.expires_at_unix_ms = Date.now() + 90000;
    resign(future);
    await refused(future);
    assert.equal((await ctx.db.get('SELECT status FROM morphogenesis_transition_snapshots')).status, 'prepared');
    console.log('05.07: real Rust accepts current pinned authority; refuses invalid signature, untrusted key, expired and future claims.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
