'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { digest } = require('../src/services/evidenceProtocol/canonical');
const streaming = require('../src/services/evidenceProtocol/fileDigest');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-file-digest-'));
try {
  const filename = path.join(directory, 'bytes');
  for (const size of [0, 1, 2, 3, 4, 196607, 196608, 196609, 392217]) {
    const bytes = crypto.randomBytes(size);
    fs.writeFileSync(filename, bytes);
    assert.equal(streaming.rawHex(filename), crypto.createHash('sha256').update(bytes).digest('hex'));
    assert.equal(streaming.base64Json(filename), digest(bytes.toString('base64')));
  }
  const executable = fs.readFileSync(process.execPath);
  const expected = digest(executable.toString('base64'));
  const modulePath = require.resolve('../src/services/evidenceProtocol/fileDigest');
  const script = `process.stdout.write(require(${JSON.stringify(modulePath)}).base64Json(process.execPath))`;
  const child = spawnSync(process.execPath, ['--max-old-space-size=32', '-e', script], { encoding: 'utf8', windowsHide: true });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, expected);
  console.log('Executable fingerprints remain byte-identical under a 32 MB JavaScript heap: PASS');
} finally {
  assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
  fs.rmSync(directory, { recursive: true, force: true });
}
