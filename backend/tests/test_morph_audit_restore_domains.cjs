'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    const before = structuredClone(JSON.parse(require('../src/services/collectiveStateService').serializeState(ctx.collectiveState)));
    const snapshot = await snapshots.capture({ ...ctx, transitionId: 'audit-restore-domains' });
    const file = path.join(ctx.root, 'workspace', 'state.txt');
    const bytes = fs.readFileSync(file);
    await snapshots.markApplying({ db: ctx.db, id: snapshot.id, authority: { decision: 'APPLY' } });
    fs.writeFileSync(file, 'changed');
    ctx.collectiveState.budgets.remaining = 0;
    ctx.collectiveState.agents.get(ctx.agentId).lease = ['all'];
    await ctx.db.run('UPDATE agents SET role=?,cognitive_budget=1 WHERE id=?', 'changed-role', ctx.agentId);
    const restored = await snapshots.restore({ db: ctx.db, id: snapshot.id, collectiveState: ctx.collectiveState });
    assert.equal(restored.restored, true);
    assert.deepEqual(fs.readFileSync(file), bytes);
    assert.equal((await ctx.db.get('SELECT role FROM agents WHERE id=?', ctx.agentId)).role, 'orchestrator');
    assert.deepEqual(JSON.parse(require('../src/services/collectiveStateService').serializeState(ctx.collectiveState)), before);
    console.log('13.03: workspace bytes, persisted role and full serialized collective budgets/leases restored. External provider sessions are outside this fixture.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
