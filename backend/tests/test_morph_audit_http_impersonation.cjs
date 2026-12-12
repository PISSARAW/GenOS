'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditHttp.cjs');

async function main() {
  const ctx = await fixture.create();
  try {
    const body = { user: { isAuthenticated: true, role: 'admin', keyId: 'audit-operator', permissions: ['all'] },
      tenant: { organizationId: 'morph-org', projectId: 'morph-project' } };
    assert.equal((await ctx.request({ body })).status, 401);
    assert.equal((await ctx.request({ body,
      headers: { authorization: 'Bearer ' + ctx.tokens.viewer } })).status, 403);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    console.log('05.02: payload identity cannot replace authenticated HTTP principal or grant write rights.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
