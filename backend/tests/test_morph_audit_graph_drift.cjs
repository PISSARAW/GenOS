'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const authority = require('../src/services/morphogenesis/morphogenesisProductionAuthority');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const graphs = require('../src/services/aTeam/workGraph/workGraphStore');
const runs = require('../src/services/aTeam/teamRunStore');

async function main() {
  const ctx = await fixture.create();
  const authorize = authority.authorize;
  try {
    authority.authorize = async input => {
      const result = await authorize(input);
      const graph = await graphs.load(ctx.db, ctx.run.workGraphId);
      await graphs.update({ db: ctx.db, workGraphId: graph.workGraphId, revision: graph.revision,
        graph: { ...graph, nodes: graph.nodes.map(node => ({ ...node, responsibility: 'concurrent responsibility' })) } });
      return result;
    };
    await assert.rejects(service.maybeReplace(ctx), /ATEAM_LIVE_MORPH_SOURCE_CHANGED/);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 0);
    assert.equal((await runs.load(ctx.db, ctx.run.teamRunId)).members[1].workerId, ctx.target.agentId);
    console.log('06.03: WorkGraph drift after real Rust admission rejected before projection commit.');
  } finally { authority.authorize = authorize; await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
