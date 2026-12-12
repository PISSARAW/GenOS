'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const preparation = require('../src/services/aTeam/adaptation/liveMorphogenesisPreparation');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const store = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  const prepare = preparation.prepare;
  try {
    preparation.prepare = async () => { throw Error('cut after durable selection'); };
    await assert.rejects(service.maybeReplace(ctx), /cut after durable selection/);
    const selected = await store.load(ctx.db, ctx.run.teamRunId);
    assert.equal(selected.execution.liveMorphogenesis.status, 'SELECTED');
    const selection = structuredClone(selected.execution.liveMorphogenesis.selection);
    preparation.prepare = prepare;
    const changed = await service.maybeReplace({ ...ctx, run: selected });
    assert.deepEqual(changed.execution.liveMorphogenesis.receipt.plan.aTeamPendingReplacement.selection, selection);
    assert.equal(await service.maybeReplace({ ...ctx, run: changed }), null);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 1);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents WHERE parent_agent_id=?', ctx.agentId)).n, 3);
    console.log('04.09: selection persists across injected interruption and resumes once with same candidate. No model launch simulated.');
  } finally { preparation.prepare = prepare; await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
