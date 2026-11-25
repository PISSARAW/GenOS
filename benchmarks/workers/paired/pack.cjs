'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { hash } = require('./freeze.cjs');

const ROOT_FILES = ['protocol.json', 'results.jsonl', 'summary.json', 'completion.json',
  'source-manifest.json', 'verification.json'];
const CASE_FILE = /^(?:result|execution|provider|request|response|process|native-campaign-\d+(?:-process)?|call-\d+)\.json$|^(?:provider-raw|call-\d+-raw)\.txt$/;

function collect(root) {
  const files = {};
  for (const name of ROOT_FILES.filter(name => fs.existsSync(path.join(root, name)))) files[name] = fs.readFileSync(path.join(root, name), 'utf8');
  const protocol = JSON.parse(files['protocol.json']);
  for (const item of protocol.items) {
    for (const seed of protocol.seeds) {
      for (const arm of ['genos', 'direct']) addCase(files, root, `${item.id}-s${seed}-${arm}`);
    }
  }
  return files;
}

function addCase(files, root, folder) {
  for (const name of fs.readdirSync(path.join(root, folder)).filter(name => CASE_FILE.test(name))) {
    const content = fs.readFileSync(path.join(root, folder, name), 'utf8');
    if (/(?:sk-proj-|sk-ant-api|ghp_)[A-Za-z0-9_-]{20,}/.test(content)) throw Error(`Potential credential: ${folder}/${name}`);
    files[`${folder}/${name}`] = content;
  }
}

function pack(root, output) {
  if (fs.existsSync(output) || fs.existsSync(output + '.manifest.json')) throw Error('Frozen evidence already exists');
  const files = collect(root);
  const packet = { schema: 'genos.portable-worker-evidence/v1', files };
  const bytes = zlib.gzipSync(Buffer.from(JSON.stringify(packet)), { level: 9 });
  const source = JSON.parse(files['source-manifest.json']);
  const seal = { schema: packet.schema, archiveSha256: hash(bytes),
    sourceDigest: source.digest, files: Object.fromEntries(Object.entries(files).map(([name, text]) => [name, hash(Buffer.from(text))])),
    scope: 'Original byte-preserved traces. Local path strings are historical metadata, never replay inputs. This seals reported evidence; it is not remote attestation of provider honesty.' };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, bytes, { flag: 'wx' });
  fs.writeFileSync(output + '.manifest.json', JSON.stringify(seal, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ output, bytes: bytes.length, files: Object.keys(files).length, sha256: seal.archiveSha256 }));
}

if (require.main === module) pack(path.resolve(process.argv[2]), path.resolve(process.argv[3]));
module.exports = { pack, collect };
