'use strict';

process.env.GENOS_DISABLE_DOTENV = '1';
process.env.GENOS_TEST_MODE = '1';
process.env.GENOS_GVX_LEDGER_HMAC_SECRET = 'trinity-truth-scope-fixture-only';
const assert = require('node:assert/strict');
const fixture = require('./helpers/missionProtocolFixture');
const { resolve } = require('../src/services/trinityTruthGraphScope');

async function main() {
  const ctx = await fixture.create();
  const parentId = ctx.normalizedMission.missionId;
  const comparisonId = `trinity_${ctx.agentId}_${ctx.executionRun.id}`;
  try {
    await ctx.db.run('UPDATE missions SET orchestrator_agent_id=? WHERE mission_id=?', ctx.agentId, parentId);
    await ctx.db.run("INSERT INTO missions(mission_id,objective,orchestrator_agent_id,status) VALUES(?,?,?,'active')",
      comparisonId, 'Bounded comparison', ctx.agentId);
    await ctx.db.exec('CREATE TABLE trinity_experiments(id TEXT PRIMARY KEY,mission_id TEXT,design_json TEXT)');
    const design = JSON.stringify({ orchestratorId: ctx.agentId });
    await ctx.db.run('INSERT INTO trinity_experiments VALUES(?,?,?)', comparisonId, comparisonId, design);
    ctx.autonomyPlan.trinity = { activated: true, missionId: comparisonId, experimentId: comparisonId };
    assert.equal(await resolve(ctx, parentId), comparisonId);
    assert.equal(await resolve({ ...ctx, executionRun: undefined }, parentId), comparisonId,
      'The persisted parent binding also resolves from the barrier without its in-memory run');
    const denied = value => assert.rejects(resolve(value, parentId), { code: 'MISSION_TRUTH_GRAPH_UNAVAILABLE' });
    await assert.rejects(resolve(ctx, 'foreign-parent'), { code: 'MISSION_TRUTH_GRAPH_UNAVAILABLE' });
    await denied({ ...ctx, executionRun: { id: 'foreign-run' } });
    await denied({ ...ctx, autonomyPlan: { trinity: { ...ctx.autonomyPlan.trinity, experimentId: 'foreign' } } });
    await ctx.db.run('UPDATE missions SET orchestrator_agent_id=? WHERE mission_id=?', 'parent', comparisonId);
    await denied(ctx);
    await ctx.db.run('UPDATE missions SET orchestrator_agent_id=? WHERE mission_id=?', ctx.agentId, comparisonId);
    await ctx.db.run('UPDATE trinity_experiments SET design_json=?', JSON.stringify({ orchestratorId: 'parent' }));
    await denied(ctx);
    await ctx.db.run('UPDATE trinity_experiments SET design_json=?', design);
    await ctx.db.run('DELETE FROM trinity_experiments');
    await denied(ctx);
    assert.equal(await resolve({ ...ctx, autonomyPlan: {} }, parentId), parentId);
    console.log('Trinity truth scope: real GVX parent, persisted experiment, both owners and barrier resolution; forged aliases and foreign bindings refused: PASS');
  } finally { await ctx.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
