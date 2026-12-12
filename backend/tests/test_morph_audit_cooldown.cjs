'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditAuthority.cjs');
const authority = require('../src/services/morphogenesis/morphogenesisProductionAuthority');
const hysteresis = require('../src/services/morphogenesis/morphogenesisHysteresisStore');

async function check(ageMs, allowed) {
  const ctx = await fixture.create();
  try {
    const scope = { ...ctx.req.tenant, missionId: ctx.missionId };
    await hysteresis.commit({ db: ctx.db, ...scope, transitionId: 'earlier-commit',
      committedAtUnixMs: Date.now() - ageMs,
      transition: { schema: 'genos.morphogenesis-hysteresis-transition/v1', baseVersion: 0, nextVersion: 1, budgetLeft: 0.8 } });
    const state = await hysteresis.load(ctx.db, scope);
    const body = authority.request({ ...ctx.input, hysteresisState: state });
    const result = await fixture.adjudicate(body);
    assert.equal(result.json?.decision === 'APPLY', allowed, JSON.stringify(result));
    assert.equal((await hysteresis.load(ctx.db, scope)).version, 1);
  } finally { await ctx.close(); }
}
async function main() {
  await check(0, false);
  await check(31000, true);
  console.log('04.08: actual Rust reads durable last-commit time and enforces default cooldown before/after 30 seconds.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
