'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    const snapshot = await snapshots.capture({ ...ctx, transitionId: 'audit-integrity' });
    await assert.rejects(ctx.db.run('UPDATE morphogenesis_transition_snapshots SET payload_json=? WHERE snapshot_id=?',
      '{}', snapshot.id), /immutable/);
    const db = { get: async (...args) => ({ ...await ctx.db.get(...args), payload_json: '{}' }) };
    await assert.rejects(snapshots.load({ db, id: snapshot.id }),
      { code: 'MORPHOGENESIS_SNAPSHOT_INTEGRITY_FAILED' });
    await assert.rejects(snapshots.load({ db: ctx.db, id: 'missing-snapshot' }),
      { code: 'MORPHOGENESIS_SNAPSHOT_NOT_FOUND' });
    assert.equal((await snapshots.load({ db: ctx.db, id: snapshot.id })).row.status, 'prepared');
    console.log('13.01: durable immutability and corrupted-read hash rejection; missing identity rejected.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
