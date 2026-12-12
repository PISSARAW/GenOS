'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    const committed = await service.maybeReplace(ctx);
    const id = committed.members[1].workerId;
    for (let index = 0; index < 20; index++) {
      const observed = { ...ctx.observed, verdicts: index % 2 ? new Map() : ctx.observed.verdicts };
      assert.equal(await service.maybeReplace({ ...ctx, run: committed, observed }), null);
    }
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents WHERE parent_agent_id=?', ctx.agentId)).n, 3);
    assert.equal(committed.members[1].workerId, id);
    console.log('15.05: twenty alternating post-commit observations cannot cascade replacements in the one-replacement profile.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
