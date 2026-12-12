'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

function failure(code, message) { return Object.assign(new Error(message), { code }); }
function hash(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }
function git(root, args) { return execFileSync('git', ['-C', root, ...args], { windowsHide: true }); }

function sourceFile(root, name) {
  const filename = fs.realpathSync(path.join(root, name));
  if (!filename.startsWith(root + path.sep)) throw failure('MORPH_PROVENANCE_PATH', 'Source escapes checkout.');
  if (name === '.env') throw failure('MORPH_PROVENANCE_SECRET', 'A private environment cannot be tracked.');
  const data = fs.readFileSync(filename);
  return { path: name, bytes: data.length, sha256: hash(data) };
}

function capture(root) {
  root = fs.realpathSync(root);
  if (git(root, ['status', '--porcelain', '--untracked-files=all']).length) {
    throw failure('MORPH_PROVENANCE_DIRTY', 'Qualification requires a clean committed checkout.');
  }
  const head = git(root, ['rev-parse', 'HEAD']).toString().trim();
  const names = git(root, ['ls-files', '-z']).toString().split('\0').filter(Boolean).sort();
  const files = names.map(name => sourceFile(root, name));
  return { schema: 'genos.morph-source-provenance/v1', head, files,
    sourceDigest: hash(JSON.stringify(files)), clean: true };
}

function verify(root, expected) {
  const actual = capture(root);
  if (actual.head !== expected.head || actual.sourceDigest !== expected.sourceDigest) {
    throw failure('MORPH_PROVENANCE_CHANGED', 'Checkout differs from the launch manifest.');
  }
  return { verified: true, head: actual.head, sourceDigest: actual.sourceDigest };
}

if (require.main === module) {
  try {
    const [operation, root, filename] = process.argv.slice(2);
    const outside = path.relative(fs.realpathSync(root), path.resolve(filename));
    if (!outside.startsWith('..') && !path.isAbsolute(outside)) {
      throw failure('MORPH_PROVENANCE_OUTPUT', 'Keep evidence outside the checkout.');
    }
    if (operation === 'capture') fs.writeFileSync(filename, JSON.stringify(capture(root), null, 2), { flag: 'wx' });
    else if (operation === 'verify') console.log(JSON.stringify(verify(root, JSON.parse(fs.readFileSync(filename)))));
    else throw failure('MORPH_PROVENANCE_COMMAND', 'Use capture or verify.');
  } catch (error) { console.error(error.code, error.message); process.exitCode = 1; }
}

module.exports = { capture, verify, hash };
