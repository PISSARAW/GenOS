'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const database = require('../src/db');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    await ctx.db.run('DELETE FROM gqel_quality_receipts WHERE run_id=?', ctx.sourceRunId);
    await database.closeDatabase();
    ctx.db = await database.getDatabase(ctx.filename);
    assert.equal(await service.maybeReplace(ctx), null);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents WHERE parent_agent_id=?', ctx.agentId)).n, 2);
    console.log('12.09: missing source receipt after database restart cannot trigger a replacement from stale observed verdicts.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
