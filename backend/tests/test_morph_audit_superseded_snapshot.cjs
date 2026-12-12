'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    const old = await snapshots.capture({ ...ctx, transitionId: 'audit-old' });
    const current = await snapshots.capture({ ...ctx, transitionId: 'audit-current' });
    await snapshots.markApplying({ db: ctx.db, id: current.id, authority: { decision: 'APPLY' } });
    await snapshots.markCommitted({ db: ctx.db, id: current.id });
    const file = path.join(ctx.root, 'workspace', 'state.txt');
    fs.writeFileSync(file, 'current committed state');
    await assert.rejects(snapshots.restore({ db: ctx.db, id: old.id, collectiveState: ctx.collectiveState }),
      { code: 'MORPHOGENESIS_SNAPSHOT_SUPERSEDED' });
    assert.equal(fs.readFileSync(file, 'utf8'), 'current committed state');
    assert.equal((await snapshots.load({ db: ctx.db, id: old.id })).row.status, 'prepared');
    await assert.rejects(snapshots.restore({ db: ctx.db, id: current.id, collectiveState: ctx.collectiveState }),
      { code: 'MORPHOGENESIS_SNAPSHOT_STATE_CONFLICT' });
    await assert.rejects(ctx.db.run('UPDATE morphogenesis_snapshot_order SET sequence=99 WHERE snapshot_id=?', old.id),
      /immutable/);
    const restoring = await snapshots.capture({ ...ctx, transitionId: 'audit-restoring' });
    await require('../src/services/morphogenesis/snapshotRestoreFence').beginRestore({ db: ctx.db, id: restoring.id });
    const blocked = await snapshots.capture({ ...ctx, transitionId: 'audit-blocked' });
    await assert.rejects(snapshots.markApplying({ db: ctx.db, id: blocked.id, authority: { decision: 'APPLY' } }),
      { code: 'MORPHOGENESIS_SNAPSHOT_STATE_CONFLICT' });
    console.log('13.07: old prepared snapshot cannot undo a later committed transition.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
