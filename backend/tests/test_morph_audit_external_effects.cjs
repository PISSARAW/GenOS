'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const snapshots = require('../src/services/morphogenesis/morphogenesisTransitionSnapshotService');

async function main() {
  const ctx = await fixture.create();
  try {
    const snapshot = await snapshots.capture({ ...ctx, transitionId: 'audit-external-effect' });
    await snapshots.markApplying({ db: ctx.db, id: snapshot.id, authority: { decision: 'APPLY' } });
    const external = path.join(ctx.root, 'outside-workspace-effect.txt');
    fs.writeFileSync(external, 'effect acknowledged by external store');
    const result = await snapshots.restore({ db: ctx.db, id: snapshot.id, collectiveState: ctx.collectiveState });
    assert.equal(result.restored, true);
    assert.equal(fs.readFileSync(external, 'utf8'), 'effect acknowledged by external store');
    assert.equal(Object.hasOwn(result, 'externalEffectsCompensated'), false);
    console.log('13.08: local snapshot restore does not erase an external-store effect or attest compensation. External effect uses a disposable file.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
