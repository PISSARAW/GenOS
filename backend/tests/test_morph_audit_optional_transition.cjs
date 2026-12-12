'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const receipts = require('../src/services/aTeam/adaptation/liveMorphogenesisReceipt');
const store = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create({ automatic: true, noDefect: true, requireTransition: false });
  try {
    const persisted = await store.load(ctx.db, ctx.run.teamRunId);
    assert.equal(persisted.adaptiveMorphogenesis.requireTransition, false);
    assert.equal(await service.maybeReplace({ ...ctx, run: persisted }), null);
    assert.deepEqual(await receipts.forClosure(ctx.db, persisted),
      { required: false, passed: true, reason: 'no_observed_transition' });
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    assert.equal((await store.load(ctx.db, persisted.teamRunId)).members[1].workerId, ctx.target.agentId);
    console.log('14.05: formed optional policy permits the closure gate with unchanged roster and no signal. Full mission acceptance remains separate.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
