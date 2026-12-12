'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditHttp.cjs');

async function main() {
  const ctx = await fixture.create();
  try {
    const authorization = 'Bearer ' + ctx.tokens.operator;
    for (const headers of [{ 'x-organization-id': 'other-org' }, { 'x-project-id': 'other-project' },
      { 'x-organization-id': '', 'x-project-id': '' }]) {
      assert.equal((await ctx.request({ headers: { authorization, ...headers } })).status, 403);
    }
    await ctx.db.run('DELETE FROM project_memberships WHERE principal_id=?', 'audit-operator');
    assert.equal((await ctx.request({ headers: { authorization } })).status, 403);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    console.log('05.03: actual recovery HTTP route rejects wrong organization, project, missing scope and missing membership.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
