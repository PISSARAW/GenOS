'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const evidence = require('./evidence.cjs');
const { hash } = require('./freeze.cjs');
const { summary } = require('./metrics.cjs');

function toolchain(protocol) {
  const flag = process.argv.find(value => value.startsWith('--lean='));
  const executable = flag?.slice(7) || process.env.GENOS_LEAN_EXECUTABLE || 'lean';
  const result = spawnSync(executable, ['--version'], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw Error('Install Lean or pass --lean=<executable>; --integrity-only checks traces without recompiling proofs.');
  const version = result.stdout.trim();
  const semver = text => /version (\d+\.\d+\.\d+)/.exec(text)?.[1];
  assert.equal(semver(version), semver(protocol.toolchain.version), 'Lean semantic version differs');
  process.env.GENOS_LEAN_EXECUTABLE = executable;
  return { executable, version, identicalOriginalVersionString: version === protocol.toolchain.version };
}

function sources(manifest) {
  assert.equal(hash(JSON.stringify(manifest.hashes)), manifest.digest);
  const names = ['answer', 'cases', 'project', 'judge', 'reference', 'pi', 'metrics', 'provider', 'freeze'];
  for (const name of names) assert.ok(sourceMatches(fs.readFileSync(path.join(__dirname, `${name}.cjs`)),
    manifest.hashes[`benchmarks/workers/paired/${name}.cjs`]), `Historical oracle changed: ${name}`);
  const root = path.resolve(__dirname, '../../..');
  for (const filename of Object.keys(require.cache)) {
    const relative = path.relative(root, filename).replaceAll('\\', '/');
    if (!relative.startsWith('backend/src/')) continue;
    assert.ok(sourceMatches(fs.readFileSync(filename), manifest.hashes[relative]), `Historical judge dependency changed: ${relative}`);
  }
}

function sourceMatches(bytes, expected) {
  const lf = bytes.toString('utf8').replaceAll('\r\n', '\n');
  return [bytes, Buffer.from(lf), Buffer.from(lf.replaceAll('\n', '\r\n'))].some(value => hash(value) === expected);
}

async function verify(filename) {
  const files = evidence.archive(filename);
  const protocol = evidence.json(files, 'protocol.json');
  if (protocol.schema === 'genos.worker-code-single-repair/v1') {
    return require('../code-repair/verify.cjs').verify(files);
  }
  if (protocol.schema === 'genos.worker-label-three-arms/v1') {
    return require('../three-arms/verify.cjs').verify(files);
  }
  const manifest = evidence.json(files, 'source-manifest.json');
  const completion = evidence.json(files, 'completion.json');
  assert.equal(completion.status, 'finished');
  assert.equal(completion.sourceDigest, manifest.digest);
  sources(manifest);
  const integrityOnly = process.argv.includes('--integrity-only');
  const needsLean = protocol.items.some(item => ['formal_proof', 'theorem_proving'].includes(item.methodContract?.methodId));
  const compiler = integrityOnly || !needsLean ? null : toolchain(protocol);
  const rows = [];
  for (const seed of protocol.seeds) {
    for (const item of protocol.items) {
      for (const arm of ['genos', 'direct']) {
        rows.push(await require('./verify.cjs').check({ item, seed, arm, files: files.child(`${item.id}-s${seed}-${arm}`),
          protocol, integrityOnly, toolchain: compiler }));
      }
    }
  }
  const stored = files.bytes('results.jsonl').toString('utf8').trim().split('\n').map(JSON.parse);
  const sorted = values => [...values].sort((a, b) => `${a.caseId}:${a.seed}:${a.arm}`.localeCompare(`${b.caseId}:${b.seed}:${b.arm}`));
  assert.deepEqual(sorted(rows), sorted(stored));
  assert.deepEqual(summary(stored), evidence.json(files, 'summary.json'));
  assert.equal(rows.length, protocol.items.length * protocol.seeds.length * 2);
  assert.equal(new Set(rows.map(row => row.workerKind)).size, protocol.kindCount);
  sources(manifest);
  const report = { status: integrityOnly ? 'trace_integrity_verified' : 'trace_and_oracles_verified',
    rows: rows.length, kinds: protocol.kindCount, archiveSha256: files.seal.archiveSha256,
    oracleReplay: !integrityOnly, replayToolchain: compiler,
    originalFullSourceRehashed: false,
    scope: 'Portable audit of frozen reported evidence and current matching oracle sources. No original local path is opened; full historical source snapshot and remote execution honesty are not re-attested.' };
  console.log(JSON.stringify(report));
  return report;
}

module.exports = { verify, toolchain, sources, sourceMatches };
