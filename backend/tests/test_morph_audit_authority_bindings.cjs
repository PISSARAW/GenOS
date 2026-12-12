'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fixture = require('./helpers/morphAuditAuthority.cjs');
const authority = require('../src/services/morphogenesis/morphogenesisProductionAuthority');

async function main() {
  const ctx = await fixture.create();
  try {
    assert.equal((await fixture.adjudicate(ctx.body)).json?.decision, 'APPLY');
    for (const [field, value] of [['transitionSnapshotId', 'foreign-snapshot'],
      ['transitionSnapshotSha256', '0'.repeat(64)], ['transitionPlanSha256', '0'.repeat(64)],
      ['missionId', 'foreign-mission']]) {
      const body = { ...structuredClone(ctx.body), [field]: value };
      assert.notEqual((await fixture.adjudicate(body)).json?.decision, 'APPLY', field);
    }
    const body = structuredClone(ctx.body);
    body.transitionPlan.reason = 'tampered plan';
    assert.notEqual((await fixture.adjudicate(body)).json?.decision, 'APPLY');
    for (const field of ['organization_id', 'project_id', 'mission_id']) {
      const scoped = structuredClone(ctx.body);
      scoped.transitionAuthority.claims[field] = 'foreign-scope';
      scoped.transitionAuthority.signature = crypto.sign(null,
        authority.signingBytes(scoped.transitionAuthority.claims),
        process.env.GENOS_CLI_AUTHORITY_PRIVATE_KEY_PEM).toString('hex');
      assert.notEqual((await fixture.adjudicate(scoped)).json?.decision, 'APPLY', field);
    }
    console.log('05.09: real Rust refuses altered plan/snapshot/mission and signed authority scope mismatching durable hysteresis.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
