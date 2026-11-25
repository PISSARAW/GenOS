'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { hash } = require('./freeze.cjs');

function relative(name) {
  if (!name || name.includes('\\') || path.posix.isAbsolute(name)
    || name.split('/').some(part => !part || part === '.' || part === '..') || name.includes(':')) {
    throw Error('Unsafe evidence path');
  }
  return name;
}

function directory(root) {
  return { bytes: name => fs.readFileSync(path.join(root, relative(name))),
    names: name => fs.readdirSync(name ? path.join(root, relative(name)) : root),
    child: name => directory(path.join(root, relative(name))) };
}

function archive(filename) {
  const compressed = fs.readFileSync(filename);
  const seal = JSON.parse(fs.readFileSync(filename + '.manifest.json', 'utf8'));
  if (hash(compressed) !== seal.archiveSha256) throw Error('Evidence archive digest mismatch');
  const packet = JSON.parse(zlib.gunzipSync(compressed, { maxOutputLength: 128 * 1024 * 1024 }));
  if (packet.schema !== 'genos.portable-worker-evidence/v1') throw Error('Unknown evidence schema');
  for (const [name, content] of Object.entries(packet.files)) {
    relative(name);
    if (hash(Buffer.from(content)) !== seal.files[name]) throw Error(`Evidence changed: ${name}`);
  }
  if (Object.keys(packet.files).length !== Object.keys(seal.files).length) throw Error('Evidence inventory mismatch');
  return { ...memory(packet.files), seal };
}

function memory(files, prefix = '') {
  return {
    bytes(name) {
      const key = prefix + relative(name);
      if (!Object.hasOwn(files, key)) throw Error(`Missing evidence: ${key}`);
      return Buffer.from(files[key]);
    },
    names(name) {
      const base = prefix + (name ? relative(name) + '/' : '');
      return [...new Set(Object.keys(files).filter(key => key.startsWith(base))
        .map(key => key.slice(base.length).split('/')[0]))];
    },
    child: name => memory(files, prefix + relative(name) + '/')
  };
}

const json = (files, name) => JSON.parse(files.bytes(name).toString('utf8'));
module.exports = { directory, archive, memory, relative, json };
