'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

test('three independent HTTP processes recover pending, approved and rejected requests, then persist revocation and replay', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-guardian-restart-'));
  const filename = path.join(root, 'guardianship.db');
  for (const phase of ['seed', 'resume', 'replay']) {
    const child = spawnSync(process.execPath, [path.join(__dirname, 'helpers/guardianRestartPhase.cjs'), phase, filename], {
      encoding: 'utf8', timeout: 60_000, windowsHide: true, maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, GENOS_ADMIN_PASSWORD: 'guardian-restart-test', GENOS_SQLITE_SYNCHRONOUS: 'NORMAL' } });
    fs.writeFileSync(path.join(root, `${phase}.log`), `${child.stdout || ''}\n${child.stderr || ''}`);
    assert.equal(child.status, 0, `${phase}: ${child.error || ''}\n${child.stdout}\n${child.stderr}`);
    assert.match(child.stdout, new RegExp(`guardian process ${phase}: PASS`));
  }
  console.log(`Guardian restart evidence: ${root}`);
});
