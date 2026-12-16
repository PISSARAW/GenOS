'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');

const ROOT = path.resolve(__dirname, '../..');

function atLeast(version, floor) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const actual = version.split('.').map(Number);
  const expected = floor.split('.').map(Number);
  const index = actual.findIndex((value, position) => value !== expected[position]);
  return index < 0 || actual[index] > expected[index];
}

function assertLock(directory) {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, directory, 'package-lock.json'), 'utf8'));
  const floors = { 'cross-spawn': '7.1.2', tar: '8.1.3' };
  for (const [location, entry] of Object.entries(lock.packages)) {
    for (const [name, floor] of Object.entries(floors)) {
      if (!location.endsWith(`node_modules/${name}`)) continue;
      assert.ok(atLeast(entry.version, floor), `${directory}/${location} is below ${floor}`);
    }
  }
}

function removeFixture(directory) {
  assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
  assert.ok(path.basename(directory).startsWith('genos-dependency-security-'));
  fs.rmSync(directory, { recursive: true, force: true });
}

function windowsProbe(spawn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-dependency-security-'));
  const script = path.join(directory, 'forward arguments.cmd');
  const payload = '" & echo injected>marker.txt & rem "';
  const args = [payload, 'two words', '%GENOS_DEP_SECURITY%'];
  try {
    fs.writeFileSync(path.join(directory, 'arguments.cjs'),
      'process.stdout.write(JSON.stringify(process.argv.slice(2)));');
    fs.writeFileSync(script, `@echo off\r\n"${process.execPath}" "%~dp0arguments.cjs" %*\r\n`);
    const options = { cwd: directory, encoding: 'utf8', windowsHide: true,
      env: { ...process.env, 'GENOS_DEP_SECURITY^': 'unexpected-expansion' } };
    const result = spawn.sync(script, args, options);
    let newlineRefused = false;
    try { spawn.sync(script, ['line\nbreak'], options); }
    catch (error) { newlineRefused = error instanceof TypeError; }
    return { status: result.status, stdout: result.stdout, stderr: result.stderr,
      injected: fs.existsSync(path.join(directory, 'marker.txt')), args, newlineRefused };
  } finally { removeFixture(directory); }
}

function assertInstalled(directory) {
  const localRequire = createRequire(path.join(ROOT, directory, 'package.json'));
  const installed = localRequire('cross-spawn/package.json');
  assert.ok(atLeast(installed.version, '7.1.2'), `${directory}: vulnerable installed cross-spawn`);
  if (process.platform !== 'win32') return;
  const result = windowsProbe(localRequire('cross-spawn'));
  assert.equal(result.injected, false, `${directory}: batch argument executed a command`);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), result.args);
  assert.equal(result.newlineRefused, true, 'Batch newlines must be rejected');
}

function main() {
  for (const directory of ['.', 'backend', 'mcp']) assertLock(directory);
  for (const directory of ['backend', 'mcp']) assertInstalled(directory);
  console.log(`Dependency floors and installed cross-spawn verified; Windows batch regression: ${process.platform === 'win32' ? 'PASS' : 'not applicable'}.`);
}

if (require.main === module) main();
module.exports = { windowsProbe };
