'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    const prior = structuredClone(ctx.run.members[1]);
    const changed = await service.maybeReplace(ctx);
    const current = changed.members[1];
    for (const key of Object.keys(prior).filter(key => !['workerId', 'agentId', 'role', 'mission'].includes(key))) {
      assert.deepEqual(current[key], prior[key], key);
    }
    assert.equal(current.role, prior.role);
    assert.ok(current.mission.startsWith(prior.mission));
    const source = changed.execution.liveMorphogenesis.receipt.plan.aTeamPendingReplacement.source;
    assert.ok(current.mission.includes(source.receiptId));
    assert.ok(current.mission.includes(JSON.stringify(source.defects)));
    assert.notEqual(current.workerId, prior.workerId);
    console.log('09.07: persisted replacement preserves every task/contract field and appends exact source observations. Model comprehension remains separate.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
