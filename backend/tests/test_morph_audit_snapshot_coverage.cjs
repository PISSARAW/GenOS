'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    const snapshot = await snapshots.capture({ ...ctx, transitionId: 'audit-complete' });
    const saved = await snapshots.load({ db: ctx.db, id: snapshot.id });
    const actual = await ctx.db.all('SELECT id FROM agents WHERE workspace_id=? ORDER BY id', 'morph-ws');
    assert.deepEqual(saved.payload.agentIds, actual.map(row => row.id));
    assert.deepEqual(saved.payload.agents.map(row => row.id), saved.payload.agentIds);
    assert.equal(saved.payload.workspaces.length, 1);
    assert.equal(saved.payload.workspaces[0].workspace.id, 'morph-ws');
    assert.equal(saved.payload.tenant.organizationId, ctx.req.tenant.organizationId);
    assert.equal(saved.payload.tenant.projectId, ctx.req.tenant.projectId);
    assert.equal(saved.payload.tenant.missionId, ctx.missionId);
    assert.equal(saved.row.plan_hash, snapshots.digest(ctx.plan));
    assert.equal(saved.row.snapshot_hash, snapshots.digest(saved.payload));
    console.log('06.01: independent database roster matches captured agents and workspace in the bounded fixture.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
