'use strict';
const assert = require('node:assert/strict');
const fixture = require('./ateamLiveMorphogenesisFixture.cjs');
const service = require('../../src/services/aTeam/adaptation/liveMorphogenesisService');
const store = require('../../src/services/aTeam/teamRunStore');
const { MorphParticipant } = require('../../src/services/morphProtocol/participant');

async function create() {
  const ctx = await fixture.create();
  const commit = MorphParticipant.prototype.commit;
  try {
    MorphParticipant.prototype.commit = async () => { throw Error('audit lost ACK after commit'); };
    await assert.rejects(service.maybeReplace(ctx), /irreversible MORPH decision/);
    ctx.run = await store.load(ctx.db, ctx.run.teamRunId);
    assert.equal(ctx.run.execution.liveMorphogenesis.status, 'PENDING_FINALIZE');
    return ctx;
  } catch (error) { await ctx.close(); throw error; }
  finally { MorphParticipant.prototype.commit = commit; }
}

module.exports = { create };
