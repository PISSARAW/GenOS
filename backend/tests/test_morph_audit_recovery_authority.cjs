'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditRecovery.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const receipts = require('../src/services/aTeam/adaptation/liveMorphogenesisReceipt');

async function main() {
  const ctx = await fixture.create();
  const clock = Date.now;
  const trust = process.env.GENOS_CLI_AUTHORITY_TRUST_JSON;
  try {
    Date.now = () => clock() + 60000;
    await assert.rejects(service.maybeReplace(ctx), /MISSION_MORPH_NATIVE_AUTHORITY_EXPIRED/);
    Date.now = clock;
    process.env.GENOS_CLI_AUTHORITY_TRUST_JSON = '{}';
    await assert.rejects(service.maybeReplace(ctx), /MISSION_MORPH_NATIVE_AUTHORITY_REVOKED/);
    assert.equal((await ctx.db.get('SELECT status FROM morphogenesis_transition_snapshots')).status, 'committed');
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    process.env.GENOS_CLI_AUTHORITY_TRUST_JSON = trust;
    const recovered = await service.maybeReplace(ctx);
    assert.equal((await receipts.verify(ctx.db, recovered)).passed, true);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    console.log('12.10: committed native recovery refuses expired and revoked authority without rollback; restored trust finalizes once.');
  } finally { Date.now = clock; process.env.GENOS_CLI_AUTHORITY_TRUST_JSON = trust; await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
