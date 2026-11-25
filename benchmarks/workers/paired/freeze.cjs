'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../../..');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true }).trim();

function freeze(directory) {
  const destination = path.join(directory, 'source');
  fs.mkdirSync(destination);
  const files = new Set(git(['ls-files', '-z']).split('\0').filter(Boolean));
  for (const name of fs.readdirSync(__dirname)) files.add(`benchmarks/workers/paired/${name}`);
  const hashes = {};
  for (const file of [...files].sort()) copy({ file, destination, hashes });
  for (const name of ['node_modules', 'backend/node_modules', 'mcp/node_modules']) {
    const target = path.join(ROOT, name);
    if (!fs.existsSync(target)) continue;
    fs.mkdirSync(path.dirname(path.join(destination, name)), { recursive: true });
    fs.symlinkSync(target, path.join(destination, name), process.platform === 'win32' ? 'junction' : 'dir');
  }
  const manifest = { revision: git(['rev-parse', 'HEAD']), status: git(['status', '--porcelain']),
    root: ROOT, destination, hashes, digest: hash(JSON.stringify(hashes)),
    dependencies: 'node_modules shared read-only by convention; lockfiles hashed in source manifest' };
  fs.writeFileSync(path.join(directory, 'source-manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

function copy(input) {
  const file = path.join(ROOT, input.file);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return;
  if (/(^|\/)\.env(?:$|\.)/.test(input.file) && !input.file.endsWith('.example')) return;
  if (/\.(db|sqlite|sqlite3)(-|$)/i.test(input.file)) return;
  const bytes = fs.readFileSync(file);
  const target = path.join(input.destination, input.file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes, { flag: 'wx' });
  input.hashes[input.file] = hash(bytes);
}

function verify(manifest) {
  for (const [name, expected] of Object.entries(manifest.hashes)) {
    if (hash(fs.readFileSync(path.join(manifest.destination, name))) !== expected) {
      throw Error(`Frozen source changed: ${name}`);
    }
  }
  return true;
}

module.exports = { freeze, verify, hash, ROOT };
