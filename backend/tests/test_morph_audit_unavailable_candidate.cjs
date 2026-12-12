'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const store = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    const before = await ctx.db.get('SELECT COUNT(*) AS n FROM agents');
    for (const status of ['running', 'completed']) {
      await ctx.db.run('UPDATE agents SET status=? WHERE id=?', status, ctx.target.agentId);
      assert.equal(await service.maybeReplace(ctx), null);
      const saved = await store.load(ctx.db, ctx.run.teamRunId);
      assert.equal(saved.execution.liveMorphogenesis.status, 'WATCHING');
      assert.equal(saved.members[1].workerId, ctx.target.agentId);
      assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents')).n, before.n);
      assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    }
    console.log('04.06: authenticated defect with no pending consumer causes abstention, no standby or snapshot.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
