'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const fixture = require('./helpers/morphAuditRepository.cjs');
const provenance = require('../../scripts/qualification/morph-provenance.cjs');

const ctx = fixture.create();
try {
  const manifest = provenance.capture(ctx.root);
  assert.equal(provenance.verify(ctx.root, manifest).verified, true);
  fs.writeFileSync(path.join(ctx.root, 'source.cjs'), 'module.exports=2;\n');
  assert.throws(() => provenance.verify(ctx.root, manifest), { code: 'MORPH_PROVENANCE_DIRTY' });
  ctx.git(['add', 'source.cjs']);
  ctx.commit();
  assert.throws(() => provenance.verify(ctx.root, manifest), { code: 'MORPH_PROVENANCE_CHANGED' });
  fs.writeFileSync(path.join(ctx.root, 'untracked.cjs'), 'uncommitted source');
  assert.throws(() => provenance.capture(ctx.root), { code: 'MORPH_PROVENANCE_DIRTY' });
  console.log('02.01: real Git checkout required, dirty and changed committed source refused.');
} finally { ctx.close(); }
