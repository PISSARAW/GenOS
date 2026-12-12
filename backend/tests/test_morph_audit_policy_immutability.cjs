'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const store = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create({ automatic: true, pressureRatio: 0.5 });
  try {
    const patches = [{ version: 1 }, { mode: 'manual' }, { budgetPressureRatio: 0.1 },
      { requireTransition: false }, { defectCodes: ['OTHER_DEFECT'] }];
    for (const patch of patches) {
      await assert.rejects(store.update({ db: ctx.db, teamRunId: ctx.run.teamRunId,
        revision: ctx.run.revision, patch: {
          adaptiveMorphogenesis: { ...ctx.run.adaptiveMorphogenesis, ...patch }
        } }), { code: 'ATEAM_LIVE_MORPH_POLICY_CHANGED' });
    }
    await assert.rejects(store.update({ db: ctx.db, teamRunId: ctx.run.teamRunId,
      revision: ctx.run.revision, patch: { adaptiveMorphogenesis: undefined } }),
    { code: 'ATEAM_LIVE_MORPH_POLICY_CHANGED' });
    const saved = await store.load(ctx.db, ctx.run.teamRunId);
    assert.deepEqual(saved.adaptiveMorphogenesis, ctx.run.adaptiveMorphogenesis);
    assert.equal(saved.revision, ctx.run.revision);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    console.log('04.02: all formed policy fields and removal refused, revision unchanged.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
