'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');
const enforcement = require('../src/services/agents/workerContractEnforcement');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    const prior = JSON.parse((await ctx.db.get('SELECT metadata_json FROM agents WHERE id=?', ctx.target.agentId)).metadata_json).workerContract;
    const changed = await service.maybeReplace(ctx);
    const id = changed.members[1].workerId;
    const current = JSON.parse((await ctx.db.get('SELECT metadata_json FROM agents WHERE id=?', id)).metadata_json).workerContract;
    assert.ok(prior.authority);
    for (const field of ['authority', 'resources', 'limits', 'evidence', 'expressedCapabilities', 'spawnBudget', 'delegationDepth']) {
      assert.deepEqual(current[field], prior[field], field);
    }
    for (const right of ['spawn', 'delegate', 'topology']) {
      const forged = structuredClone(current);
      forged.authority[right] = true;
      assert.throws(() => enforcement.assertRuntimeContract(forged, 'creative_worker'),
        { code: 'INVALID_WORKER_CONTRACT' });
    }
    console.log('05.10: persisted rights/resources/limits conserved; forged delegation and topology rejected.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
