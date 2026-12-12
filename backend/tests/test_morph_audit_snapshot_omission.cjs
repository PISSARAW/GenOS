'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    ctx.collectiveState.agents.set('missing-member', { id: 'missing-member', status: 'idle' });
    await assert.rejects(snapshots.capture({ ...ctx, transitionId: 'audit-omitted' }),
      { code: 'MORPHOGENESIS_SNAPSHOT_INCOMPLETE' });
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    assert.equal((await ctx.db.get('SELECT status FROM agents WHERE id=?', ctx.agentId)).status, 'idle');
    ctx.collectiveState.agents.delete('missing-member');
    ctx.plan.actions.push({ type: 'rebind', agentId: 'missing-action-owner', targetRole: 'verifier' });
    await assert.rejects(snapshots.capture({ ...ctx, transitionId: 'audit-action-omitted' }),
      { code: 'MORPHOGENESIS_SNAPSHOT_INCOMPLETE' });
    assert.equal((await ctx.db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n, 0);
    console.log('06.02: missing declared member and missing action owner refuse capture without durable snapshot.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
