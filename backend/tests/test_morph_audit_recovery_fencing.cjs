'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditRecovery.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');

async function main() {
  const ctx = await fixture.create();
  try {
    const before = await ctx.db.get('SELECT COUNT(*) AS n FROM strategy_execution_runs');
    await assert.rejects(service.maybeReplace({ ...ctx, runnerToken: 'foreign-runner' }),
      { code: 'ATEAM_RUN_LEASE_LOST' });
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM strategy_execution_runs')).n, before.n);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    assert.equal((await ctx.db.get('SELECT status FROM morphogenesis_transition_snapshots')).status, 'committed');
    console.log('12.14: unauthorized runner cannot resolve a pending committed branch or launch new work.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
