'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditRecovery.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const store = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create();
  try {
    const key = ctx.run.execution.liveMorphogenesis.plan.collectiveStorageKey;
    const row = await ctx.db.get('SELECT value FROM collective_state WHERE key=?', key);
    assert.ok(row);
    await ctx.db.run('DELETE FROM collective_state WHERE key=?', key);
    await assert.rejects(service.maybeReplace(ctx), /MISSION_MORPH_RECOVERY_STATE_MISSING/);
    const saved = await store.load(ctx.db, ctx.run.teamRunId);
    assert.equal(saved.execution.liveMorphogenesis.status, 'PENDING_FINALIZE');
    assert.equal((await ctx.db.get('SELECT status FROM morphogenesis_transition_snapshots')).status, 'committed');
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    await ctx.db.run('INSERT INTO collective_state(key,value) VALUES(?,?)', key, row.value);
    assert.equal((await service.maybeReplace({ ...ctx, run: saved })).execution.liveMorphogenesis.status, 'COMMITTED');
    console.log('12.13: missing durable poststate refuses finalization explicitly and preserves irrevocable commit.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
