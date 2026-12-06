'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
const territories = require('../src/services/daemon/daemonTerritoryService');
const cycle = require('../src/services/daemon/residentDaemonCycleService');
const observerService = require('../src/services/daemon/repositoryObserverService');

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

async function main() {
  const value = await fixture();
  try {
    fs.mkdirSync(path.join(value.root, 'inside'));
    fs.writeFileSync(path.join(value.root, 'inside', 'module.js'), 'module.exports = true;\n');
    git(value.root, ['init']);
    git(value.root, ['config', 'user.email', 'scope@example.invalid']);
    git(value.root, ['config', 'user.name', 'Scope fixture']);
    git(value.root, ['add', '.']);
    git(value.root, ['commit', '-m', 'fixture']);
    await value.db.run("UPDATE daemon_territories SET scope_path = '/inside/', head_sha = ? WHERE id = ?",
      git(value.root, ['rev-parse', 'HEAD']), value.context.territoryId);
    await cycle.runCycle(value.context);
    const observer = await observerService.createObserver({ db: value.db, rootPath: value.root, territoryId: value.context.territoryId });
    fs.writeFileSync(path.join(value.root, 'probe.js'), 'changed outside the territory');
    const outside = await observerService.observeRepository(observer);
    assert.deepEqual(outside.snapshot.files, []);
    assert.equal(outside.worktree, null);
    fs.writeFileSync(path.join(value.root, 'inside', 'module.js'), 'module.exports = false;\n');
    const inside = await observerService.observeRepository(observer);
    assert.deepEqual(inside.snapshot.files, ['inside/module.js']);
    assert.equal(inside.worktree.logged, true);
    assert.equal((await territories.getTerritory(value.db, { id: value.context.territoryId })).territory.state, 'ACTIVE');
    await assert.rejects(observerService.createObserver({ db: value.db, rootPath: path.dirname(value.root), territoryId: value.context.territoryId }), /root mismatch/);
    console.log('Scoped observer ignores outside worktree changes and indexes only its registered territory.');
  } finally { await closeFixture(value); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
