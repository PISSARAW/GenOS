'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const frozen = require('../paired/freeze.cjs');

function plan(toolchain) {
  const protocol = structuredClone(require('./protocol.json'));
  const seen = new Set();
  protocol.items = require('../paired/cases.cjs').cases().filter(item => {
    if (seen.has(item.workerKind)) return false;
    seen.add(item.workerKind); return true;
  });
  for (const item of protocol.items) {
    if (item.workerKind === 'formal_worker') {
      item.methodContract.parameters.toolchainVersion = toolchain.version;
      item.publicInput.parameters.toolchainVersion = toolchain.version;
      item.prompt = require('../paired/cases.cjs').prompt(item);
    }
  }
  if (seen.size !== 20) throw Error('Canonical type coverage incomplete');
  return { ...protocol, toolchain, endpoint: 'http://127.0.0.1:11434', createdAt: new Date().toISOString() };
}

async function main() {
  const root = path.resolve(process.argv[2] || '');
  if (!process.argv[2] || fs.existsSync(root) || root.startsWith(frozen.ROOT + path.sep)) throw Error('Provide a new external campaign directory');
  const executable = process.env.GENOS_LEAN_EXECUTABLE || 'lean';
  const lean = spawnSync(executable, ['--version'], { encoding: 'utf8', windowsHide: true });
  if (lean.status !== 0) throw Error('Lean must be available before the campaign');
  const protocol = plan({ executable, version: lean.stdout.trim() });
  const model = await require('../paired/run.cjs').identity(protocol.endpoint, protocol.model);
  if (model.digest !== protocol.modelDigest) throw Error('Model digest mismatch');
  fs.mkdirSync(root, { recursive: true });
  const source = frozen.freeze(root);
  protocol.sourceDigest = source.digest;
  fs.mkdirSync(path.join(root, 'host'));
  const keys = crypto.generateKeyPairSync('ed25519');
  protocol.hostPublicKey = keys.publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(path.join(root, 'host/private-key.pem'), keys.privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  fs.writeFileSync(path.join(root, 'protocol.json'), JSON.stringify(protocol, null, 2));
  await require('../paired/run.cjs').ready({ root, protocol: { ...protocol, model: { name: protocol.model } } });
  const script = path.join(source.destination, 'benchmarks/workers/three-arms/engine.cjs');
  const child = spawn(process.execPath, [script, root], { cwd: source.destination, windowsHide: true, stdio: 'inherit' });
  const status = await new Promise(resolve => child.once('exit', resolve));
  frozen.verify(source);
  if (status !== 0) throw Error(`Three-arm campaign process failed: ${status}`);
  const latest = await require('../paired/run.cjs').identity(protocol.endpoint, protocol.model);
  if (latest.digest !== protocol.modelDigest) throw Error('Model changed during campaign');
  const completion = JSON.parse(fs.readFileSync(path.join(root, 'completion.json'), 'utf8'));
  fs.writeFileSync(path.join(root, 'completion.json'), JSON.stringify({ ...completion, sourceVerified: true, modelVerified: true }, null, 2));
}

if (require.main === module) main().catch(error => { console.error(error.stack); process.exitCode = 1; });
module.exports = { plan, main };
