'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const evidence = require('../paired/evidence.cjs');
const { hash } = require('../paired/freeze.cjs');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { summary } = require('./summary.cjs');
const gate = require('./audit-gate.cjs');

function sources(files, protocol) {
  const manifest = evidence.json(files, 'source-manifest.json');
  const completion = evidence.json(files, 'completion.json');
  assert.equal(completion.status, 'finished');
  assert.equal(completion.sourceVerified, true);
  assert.equal(completion.modelVerified, true);
  assert.equal(hash(JSON.stringify(manifest.hashes)), manifest.digest);
  assert.equal(protocol.sourceDigest, manifest.digest);
  const portable = require('../paired/portable.cjs');
  assert.ok(portable.sourceMatches(fs.readFileSync(path.join(__dirname, 'protocol.json')),
    manifest.hashes['benchmarks/workers/three-arms/protocol.json']), 'Pre-registration changed');
  for (const [name, value] of Object.entries(require('./protocol.json'))) assert.deepEqual(protocol[name], value);
  assert.deepEqual(protocol.items, require('./run.cjs').plan(protocol.toolchain).items);
  for (const name of ['gate', 'host-verifier', 'trial', 'dialogue', 'public-check', 'verifier-child',
    'grade-child', 'proof-domain', 'recovery-child', 'engine', 'run', 'summary']) {
    assert.ok(portable.sourceMatches(fs.readFileSync(path.join(__dirname, name + '.cjs')),
      manifest.hashes[`benchmarks/workers/three-arms/${name}.cjs`]), `Historical controller changed: ${name}`);
  }
  const identity = evidence.json(files, 'verifier-identity.json');
  const verifierDigest = digest({ entry: manifest.hashes['benchmarks/workers/three-arms/verifier-child.cjs'],
    checks: manifest.hashes['benchmarks/workers/three-arms/public-check.cjs'], source: protocol.sourceDigest });
  assert.equal(identity.verifierDigest, verifierDigest);
  assert.equal(identity.hostPublicKey, protocol.hostPublicKey);
  return { manifest, completion, verifierDigest };
}

async function grade(input, state) {
  if (input.integrityOnly) return;
  const item = structuredClone(input.item);
  if (item.workerKind === 'formal_worker') {
    item.methodContract.parameters.toolchainVersion = input.toolchain.version;
    if (!require('./proof-domain.cjs').allowed(input.row.answer?.source, item.methodContract.parameters.claim)) {
      assert.equal(input.row.judgment.correct, false); return;
    }
  }
  let observed = state.actionEvidence;
  if (item.workerKind === 'recovery_worker') {
    observed = { observedRestoredContent: input.files.bytes('workspace/state.txt').toString('utf8') };
  }
  const checked = await require('../paired/judge.cjs').judge({ item, answer: input.row.answer, evidence: observed });
  if (item.id === 'bounded-code') checked.correct = checked.correct
    && input.files.bytes('workspace/answer.gexpr').toString('utf8') === input.row.answer?.expression;
  checked.verdict = checked.correct === null ? 'unresolved' : checked.correct ? 'success' : 'failure';
  assert.equal(checked.correct, input.row.judgment.correct, `${input.row.runId}: oracle disagreement`);
  assert.equal(checked.verdict, input.row.judgment.verdict, input.row.runId);
}

async function check(input) {
  const row = evidence.json(input.files, 'result.json');
  assert.deepEqual(row, input.row);
  assert.equal(row.workerKind, input.item.workerKind);
  assert.equal(row.context.taskDigest, digest(input.item.publicInput));
  assert.equal(row.context.verifierDigest, input.verifierDigest);
  const records = input.files.names('').filter(name => /^verification-\d+\.json$/.test(name))
    .sort().map(name => evidence.json(input.files, name));
  const witnesses = records.map(record => gate.validate(record, input));
  const state = require('./audit-dialogue.cjs').reconstruct({ ...input, records });
  const history = evidence.json(input.files, 'evidence-history.json');
  const labels = await gate.labels({ ...input, history, witnesses });
  assert.equal(row.label, labels.label, row.runId);
  const recovery = evidence.json(input.files, 'recovery-process.json');
  assert.equal(row.restartProcessExitCode, recovery.exitCode);
  assert.equal(row.restartProbeMs, recovery.wallMs);
  const denied = row.resourceFailure || row.context.publicationAt >= row.context.deadline;
  assert.equal(row.restartLabel, denied ? 'unresolved' : recovery.label);
  // Reopening occurs after publication. Expiration during the probe may only remove success.
  const expiredDuringProbe = row.context.publicationAt + recovery.wallMs >= row.context.deadline;
  if (!expiredDuringProbe) assert.equal(row.restartLabel, labels.restart, row.runId);
  else assert.ok([labels.restart, 'unresolved'].includes(row.restartLabel));
  await grade(input, state);
  return row;
}

function inventory(files, protocol) {
  for (const name of files.names('')) assert.ok(name !== 'host', 'Private host directory is forbidden');
  const rows = files.bytes('results.jsonl').toString('utf8').trim().split('\n').map(JSON.parse);
  const expected = [];
  for (const item of protocol.items) for (const seed of protocol.seeds) {
    for (const condition of protocol.conditions) for (const arm of protocol.arms) {
      expected.push(`${item.id}-s${seed}-${condition}-${arm}`);
    }
  }
  assert.equal(protocol.items.length, 20);
  assert.equal(new Set(protocol.items.map(item => item.workerKind)).size, 20);
  assert.equal(rows.length, expected.length);
  assert.equal(new Set(rows.map(row => row.runId)).size, expected.length);
  assert.equal(new Set(rows.map(row => row.context.nonce)).size, expected.length, 'Trial nonces must be unique');
  assert.deepEqual(rows.map(row => row.runId).sort(), expected.sort());
  return rows;
}

async function verify(files) {
  const protocol = evidence.json(files, 'protocol.json');
  assert.equal(protocol.schema, 'genos.worker-label-three-arms/v1');
  const context = sources(files, protocol);
  const rows = inventory(files, protocol);
  assert.equal(context.completion.rows, rows.length);
  assert.equal(context.completion.expected, rows.length);
  const integrityOnly = process.argv.includes('--integrity-only');
  const portable = require('../paired/portable.cjs');
  const toolchain = integrityOnly ? null : portable.toolchain(protocol);
  for (const row of rows) {
    const item = protocol.items.find(item => item.id === row.caseId);
    assert.ok(item);
    assert.equal(row.runId, `${row.caseId}-s${row.seed}-${row.condition}-${row.arm}`);
    await check({ files: files.child(row.runId), row, item, protocol, ...context, integrityOnly, toolchain });
  }
  assert.deepEqual(summary(rows), evidence.json(files, 'summary.json'));
  portable.sources(context.manifest);
  const report = { status: integrityOnly ? 'trace_integrity_verified' : 'trace_and_oracles_verified',
    rows: rows.length, kinds: 20, archiveSha256: files.seal?.archiveSha256 || null,
    oracleReplay: !integrityOnly, replayToolchain: toolchain, signedHostWitnessesVerified: true,
    evidenceTransitionsReplayed: true, originalFullSourceRehashed: false,
    scope: 'Portable audit of published traces, signed host witnesses, production EVIDENCE transitions and external oracle verdicts. No original local path is opened. Publisher keys do not constitute independent remote attestation.' };
  console.log(JSON.stringify(report));
  return report;
}

module.exports = { verify, check, inventory, sources };
if (require.main === module) verify(evidence.archive(path.resolve(process.argv[2]))).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});
