'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { test } = require('node:test');
const evidence = require('./evidence.cjs');

const archive = path.resolve(__dirname, '../evidence/2026-11-25-v3/evidence.json.gz');

test('Frozen public evidence can be relocated without the original source directory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-public-evidence-'));
  const copy = path.join(root, 'moved.json.gz');
  fs.copyFileSync(archive, copy);
  fs.copyFileSync(archive + '.manifest.json', copy + '.manifest.json');
  const files = evidence.archive(copy);
  assert.equal(evidence.json(files, 'completion.json').rows, 150);
  assert.equal(files.names('').filter(name => name.endsWith('-direct')).length, 75);
  const result = require('node:child_process').spawnSync(process.execPath,
    [path.join(__dirname, 'verify.cjs'), copy, '--integrity-only'], { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).status, 'trace_integrity_verified');
});

test('Portable evidence rejects archive tampering and path traversal', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-public-tamper-'));
  const copy = path.join(root, 'changed.json.gz');
  const bytes = fs.readFileSync(archive);
  bytes[20] ^= 1;
  fs.writeFileSync(copy, bytes);
  fs.copyFileSync(archive + '.manifest.json', copy + '.manifest.json');
  assert.throws(() => evidence.archive(copy), /digest mismatch/);
  assert.throws(() => evidence.relative('../secret'));
  assert.throws(() => evidence.relative('C:/secret'));
});

test('Checkout LF/CRLF conversion is accepted but changed source is refused', () => {
  const { sourceMatches } = require('./portable.cjs');
  const { hash } = require('./freeze.cjs');
  const lf = Buffer.from('const answer = 42;\n');
  const crlf = Buffer.from('const answer = 42;\r\n');
  assert.equal(sourceMatches(crlf, hash(lf)), true);
  assert.equal(sourceMatches(lf, hash(crlf)), true);
  assert.equal(sourceMatches(Buffer.from('const answer = 43;\n'), hash(lf)), false);
});
