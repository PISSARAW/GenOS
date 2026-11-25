'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT, hash } = require('../paired/freeze.cjs');

function command(program, args) {
  const result = spawnSync(program, args, { cwd: ROOT, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw Error(result.stderr || `${program} failed`);
  return result.stdout.trim();
}

function freeze(root) {
  const destination = path.join(root, 'source');
  fs.mkdirSync(destination);
  const revision = command('git', ['rev-parse', 'HEAD']);
  const archive = path.join(root, 'source.zip');
  command('git', ['archive', '--format=zip', '--output=' + archive, revision]);
  command('powershell.exe', ['-NoProfile', '-NonInteractive', '-File',
    path.join(__dirname, 'extract.ps1'), '-Archive', archive, '-Destination', destination]);
  const names = command('git', ['ls-tree', '-r', '--name-only', '-z', revision]).split('\0').filter(Boolean);
  const hashes = {};
  for (const name of names.sort()) hashes[name] = hash(fs.readFileSync(path.join(destination, name)));
  const binary = path.join(destination, 'target/debug/genos.exe');
  fs.mkdirSync(path.dirname(binary), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'target/debug/genos.exe'), binary);
  hashes['target/debug/genos.exe'] = hash(fs.readFileSync(binary));
  for (const name of ['node_modules', 'backend/node_modules', 'mcp/node_modules']) {
    fs.symlinkSync(path.join(ROOT, name), path.join(destination, name), process.platform === 'win32' ? 'junction' : 'dir');
  }
  const manifest = { revision, root: ROOT, destination, hashes, digest: hash(JSON.stringify(hashes)),
    excludedWorkingTreeChanges: command('git', ['status', '--porcelain']),
    scope: 'Committed source export plus hashed CLI copy; installed dependencies linked read-only by convention, lockfiles hashed. Full snapshot and binary not redistributed in the evidence packet.' };
  fs.writeFileSync(path.join(root, 'source-manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

module.exports = { freeze };
