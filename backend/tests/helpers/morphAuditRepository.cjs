'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

function create() {
  const parent = fs.realpathSync(os.tmpdir());
  const root = fs.realpathSync(fs.mkdtempSync(path.join(parent, 'genos-audit-repo-')));
  const git = args => execFileSync('git', ['-C', root, ...args], { windowsHide: true, stdio: 'pipe' });
  git(['init']);
  fs.writeFileSync(path.join(root, 'source.cjs'), 'module.exports=1;\n');
  git(['add', 'source.cjs']);
  const commit = () => git(['-c', 'user.name=GenOS fixture', '-c', 'user.email=fixture@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '-m', '[TEST] fixture']);
  commit();
  return { root, git, commit, close() {
    assert.equal(path.dirname(root), parent);
    assert.ok(path.basename(root).startsWith('genos-audit-repo-'));
    fs.rmSync(root, { recursive: true, force: true });
  } };
}

module.exports = { create };
