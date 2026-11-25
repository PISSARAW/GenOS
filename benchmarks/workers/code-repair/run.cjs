'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { identity, ready } = require('../paired/run.cjs');
const frozen = require('../paired/freeze.cjs');

async function main() {
  const root = path.resolve(process.argv[2] || '');
  if (!process.argv[2] || fs.existsSync(root) || root.startsWith(frozen.ROOT + path.sep)) throw Error('Supply a new external directory');
  const base = structuredClone(require('./protocol.json'));
  const before = await identity('http://127.0.0.1:11434', base.model.name);
  if (before.digest !== base.model.digest) throw Error('Model identity mismatch');
  fs.mkdirSync(root, { recursive: true });
  const source = require('./freeze.cjs').freeze(root);
  const protocol = { ...base, endpoint: 'http://127.0.0.1:11434', sourceDigest: source.digest,
    toolchain: { executable: process.env.GENOS_LEAN_EXECUTABLE || 'lean', version: 'not-used-code-only' },
    items: require('../paired/cases.cjs').cases().filter(item => item.id === 'bounded-code'),
    createdAt: new Date().toISOString() };
  fs.writeFileSync(path.join(root, 'protocol.json'), JSON.stringify(protocol, null, 2));
  fs.writeFileSync(path.join(root, 'model-before.json'), JSON.stringify(before, null, 2));
  const temporary = path.join(root, 'tmp');
  fs.mkdirSync(temporary);
  await ready({ root, protocol });
  const child = spawn(process.execPath, [path.join(source.destination, 'benchmarks/workers/code-repair/engine.cjs'), root], {
    cwd: source.destination, windowsHide: true, stdio: 'inherit',
    env: { ...process.env, TEMP: temporary, TMP: temporary, GENOS_TEST_TEMP_ROOT: temporary } });
  const status = await new Promise(resolve => child.once('exit', resolve));
  frozen.verify(source);
  if (status !== 0) throw Error(`Campaign process failed: ${status}`);
  const after = await identity(protocol.endpoint, protocol.model.name);
  if (after.digest !== protocol.model.digest) throw Error('Model changed');
  fs.writeFileSync(path.join(root, 'model-after.json'), JSON.stringify(after, null, 2));
  const completion = JSON.parse(fs.readFileSync(path.join(root, 'completion.json'), 'utf8'));
  fs.writeFileSync(path.join(root, 'completion.json'), JSON.stringify({ ...completion,
    sourceDigest: source.digest, sourceVerified: true, modelVerified: true }, null, 2));
}

module.exports = { main };
if (require.main === module) main().catch(error => { console.error(error.stack); process.exitCode = 1; });
