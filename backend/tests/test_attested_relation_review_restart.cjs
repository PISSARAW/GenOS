'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('four independent HTTP servers retain signed proofs, replay a witness, correct the source and close without duplicate execution', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-attested-review-restart-'));
  const filename = path.join(root, 'reviews.db');
  for (const phase of ['seed', 'correct', 'finish', 'replay']) {
    const result = spawnSync(process.execPath, [path.join(__dirname, 'helpers/relationReviewRestartPhase.cjs'), phase, filename], {
      encoding: 'utf8', timeout: 90_000, windowsHide: true, maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, GENOS_ADMIN_PASSWORD: 'review-restart-test', GENOS_SQLITE_SYNCHRONOUS: 'NORMAL' } });
    fs.writeFileSync(path.join(root, `${phase}.log`), `${result.stdout || ''}\n${result.stderr || ''}`);
    assert.equal(result.status, 0, `${phase}: ${result.error || ''}\n${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, new RegExp(`Attested review process ${phase}: PASS`));
  }
  console.log(`Attested review restart evidence: ${root}`);
});
