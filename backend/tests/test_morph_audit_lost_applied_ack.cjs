'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const store = require('../src/services/aTeam/teamRunStore');
const { MorphParticipant } = require('../src/services/morphProtocol/participant');

async function main() {
  const ctx = await fixture.create();
  const commit = MorphParticipant.prototype.commit;
  try {
    MorphParticipant.prototype.commit = async function loseAck(query) {
      await commit.call(this, query);
      throw Error('ACK lost AFTER durable participant application');
    };
    await assert.rejects(service.maybeReplace(ctx), /irreversible MORPH decision/);
    const pending = await store.load(ctx.db, ctx.run.teamRunId);
    const id = pending.members[1].workerId;
    assert.notEqual(id, ctx.target.agentId);
    MorphParticipant.prototype.commit = commit;
    const recovered = await service.maybeReplace({ ...ctx, run: pending });
    assert.equal(recovered.members[1].workerId, id);
    assert.equal(recovered.execution.liveMorphogenesis.status, 'COMMITTED');
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n, 1);
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 1);
    console.log('12.05: real participant application followed by injected lost response recovers with one projection and commit.');
  } finally { MorphParticipant.prototype.commit = commit; await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
