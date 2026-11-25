'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { hash } = require('../paired/freeze.cjs');
const ROOT = ['protocol.json', 'source-manifest.json', 'completion.json', 'results.jsonl',
  'summary.json', 'preflight.json', 'model-before.json', 'model-after.json', 'derived-analysis.json', 'launch-incidents.json'];
const TRACE = /^(?:input|execution|response|process|native-campaign-\d+(?:-process)?|call-\d+|result)\.json$|^call-\d+-raw\.txt$/;

function collect(root) {
  const files = {};
  for (const name of ROOT.filter(name => fs.existsSync(path.join(root, name)))) files[name] = fs.readFileSync(path.join(root, name), 'utf8');
  if (JSON.parse(files['completion.json']).status !== 'finished') throw Error('Campaign is incomplete');
  for (const row of files['results.jsonl'].trim().split('\n').map(JSON.parse)) {
    require('../paired/evidence.cjs').relative(row.runId);
    for (const name of fs.readdirSync(path.join(root, row.runId)).filter(name => TRACE.test(name))) {
      const value = fs.readFileSync(path.join(root, row.runId, name), 'utf8');
      if (/-----BEGIN (?:PRIVATE|RSA PRIVATE) KEY-----|(?:sk-proj-|sk-ant-api|ghp_)[A-Za-z0-9_-]{20,}/.test(value)) throw Error('Potential credential');
      files[row.runId + '/' + name] = value;
    }
  }
  return files;
}

function pack(root, output) {
  if (fs.existsSync(output) || fs.existsSync(output + '.manifest.json')) throw Error('Frozen archive already exists');
  const files = collect(root);
  const schema = 'genos.portable-worker-evidence/v1';
  const bytes = zlib.gzipSync(Buffer.from(JSON.stringify({ schema, files })), { level: 9 });
  const seal = { schema, archiveSha256: hash(bytes), sourceDigest: JSON.parse(files['source-manifest.json']).digest,
    files: Object.fromEntries(Object.entries(files).map(([name, content]) => [name, hash(Buffer.from(content))])),
    scope: 'Original reported traces and artifact UTF-8 bytes; no DB, environment secrets, full source export or CLI binary. Not independent remote attestation of the publisher.' };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, bytes, { flag: 'wx' });
  fs.writeFileSync(output + '.manifest.json', JSON.stringify(seal, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ output, bytes: bytes.length, files: Object.keys(files).length, sha256: seal.archiveSha256 }));
}

module.exports = { collect, pack };
if (require.main === module) pack(path.resolve(process.argv[2]), path.resolve(process.argv[3]));
