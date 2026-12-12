'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/ateamLiveMorphogenesisFixture.cjs');
const service = require('../src/services/aTeam/adaptation/liveMorphogenesisService');

async function main() {
  const ctx = await fixture.create({ automatic: true });
  try {
    const row = await ctx.db.get('SELECT receipt_json FROM gqel_quality_receipts WHERE run_id=?', ctx.sourceRunId);
    const before = await ctx.db.get('SELECT COUNT(*) AS n FROM agents');
    for (const [field, value] of [['agentId', 'foreign-worker'], ['missionId', 'foreign-mission'],
      ['artifactDigest', 'sha256:' + '0'.repeat(64)], ['sessionDigest', 'sha256:' + '0'.repeat(64)],
      ['qualityAccepted', false]]) {
      const forged = { ...JSON.parse(row.receipt_json), [field]: value };
      await ctx.db.run('UPDATE gqel_quality_receipts SET receipt_json=? WHERE run_id=?', JSON.stringify(forged), ctx.sourceRunId);
      await assert.rejects(service.maybeReplace(ctx), { code: 'GQEL_RECEIPT_INVALID' });
      assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM agents')).n, before.n);
      assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
      await ctx.db.run('UPDATE gqel_quality_receipts SET receipt_json=? WHERE run_id=?', row.receipt_json, ctx.sourceRunId);
    }
    console.log('03.07: durable source receipt mutations of identity, mission, artifact, session and acceptance rejected without effect.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
