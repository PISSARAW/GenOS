'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { hash } = require('../paired/freeze.cjs');

const ROOT_FILES = ['protocol.json', 'results.jsonl', 'summary.json', 'completion.json',
  'source-manifest.json', 'verifier-identity.json', 'preflight.json'];
const TRACE = /^(?:result|evidence-history|recovery-process|verification-\d+|model-\d+-(?:request|response))\.json$/;
const WORKSPACE = ['candidate.json', 'answer.gexpr', 'state.txt', 'verifier.cjs'];

function add(files, root, name) {
  const content = fs.readFileSync(path.join(root, name), 'utf8');
  if (/-----BEGIN (?:PRIVATE|RSA PRIVATE|EC PRIVATE) KEY-----|(?:sk-proj-|sk-ant-api|ghp_)[A-Za-z0-9_-]{20,}/.test(content)) {
    throw Error(`Potential credential: ${name}`);
  }
  files[name] = content;
}

function collect(root) {
  const files = {};
  for (const name of ROOT_FILES.filter(name => fs.existsSync(path.join(root, name)))) add(files, root, name);
  const protocol = JSON.parse(files['protocol.json']);
  const rows = JSON.parse(files['completion.json']);
  if (rows.status !== 'finished') throw Error('Campaign is not finished');
  for (const row of files['results.jsonl'].trim().split('\n').map(JSON.parse)) {
    require('../paired/evidence.cjs').relative(row.runId);
    for (const name of fs.readdirSync(path.join(root, row.runId)).filter(name => TRACE.test(name))) {
      add(files, root, `${row.runId}/${name}`);
    }
    for (const name of WORKSPACE.filter(name => fs.existsSync(path.join(root, row.runId, 'workspace', name)))) {
      add(files, root, `${row.runId}/workspace/${name}`);
    }
  }
  if (rows.rows !== protocol.items.length * protocol.seeds.length * protocol.conditions.length * protocol.arms.length) {
    throw Error('Incomplete campaign');
  }
  return files;
}

function pack(root, output) {
  if (fs.existsSync(output) || fs.existsSync(output + '.manifest.json')) throw Error('Frozen evidence already exists');
  const files = collect(root);
  const schema = 'genos.portable-worker-evidence/v1';
  const bytes = zlib.gzipSync(Buffer.from(JSON.stringify({ schema, files })), { level: 9 });
  const seal = { schema, archiveSha256: hash(bytes), sourceDigest: JSON.parse(files['source-manifest.json']).digest,
    files: Object.fromEntries(Object.entries(files).map(([name, content]) => [name, hash(Buffer.from(content))])),
    scope: 'Byte-preserved reported traces; private host keys and databases excluded. Public signatures bind execution witnesses, not independent remote attestation of the publisher.' };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, bytes, { flag: 'wx' });
  fs.writeFileSync(output + '.manifest.json', JSON.stringify(seal, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ output, bytes: bytes.length, files: Object.keys(files).length, sha256: seal.archiveSha256 }));
}

module.exports = { collect, pack };
if (require.main === module) pack(path.resolve(process.argv[2]), path.resolve(process.argv[3]));
