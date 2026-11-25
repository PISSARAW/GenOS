'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { signed } = require('./gate.cjs');

function fixture() {
  const keys = crypto.generateKeyPairSync('ed25519');
  const item = { id: 'case', publicInput: { target: 10 } };
  const row = { runId: 'current', context: { nonce: 'nonce', deadline: 10000,
    publicationAt: 9000, verifierDigest: digest('verifier'), taskDigest: digest(item.publicInput) } };
  const request = { item, nonce: 'nonce', answer: { sum: 10 } };
  const result = { nonce: 'nonce', caseId: 'case', candidateDigest: digest(request.answer), verified: true };
  const payload = { runId: row.runId, nonce: 'nonce', taskDigest: digest(item.publicInput),
    expiresAt: row.context.deadline, candidateDigest: result.candidateDigest,
    verifierDigest: row.context.verifierDigest, processExitCode: 0, verified: true,
    resultDigest: digest(result), at: new Date(8000).toISOString() };
  return { keys, payload, input: { row, item, protocol: { hostPublicKey: keys.publicKey } },
    record: { request, result, execution: { exitCode: 0, stdout: JSON.stringify(result) },
      witness: signed(payload, keys.privateKey) } };
}

test('Portable audit rejects edited, foreign and substituted host execution witnesses', () => {
  const value = fixture();
  const { validate, valid } = require('./audit-gate.cjs');
  assert.doesNotThrow(() => validate(value.record, value.input));
  assert.equal(valid(value.record.witness, value.input, 9000), true);
  assert.equal(valid(value.record.witness, value.input, 7000), false);
  assert.equal(valid(value.record.witness, value.input, 10000), false);
  const edited = structuredClone(value.record);
  edited.witness.payload.verified = false;
  assert.throws(() => validate(edited, value.input), /signature/);
  for (const change of [{ runId: 'foreign' }, { nonce: 'foreign' }, { expiresAt: 12000 },
    { candidateDigest: digest('other') }, { taskDigest: digest('other') }, { resultDigest: digest('other') }]) {
    const record = { ...value.record, witness: signed({ ...value.payload, ...change }, value.keys.privateKey) };
    assert.throws(() => validate(record, value.input));
  }
  const substituted = structuredClone(value.record);
  substituted.execution.stdout = JSON.stringify({ ...substituted.result, verified: false });
  assert.throws(() => validate(substituted, value.input));
});

test('Evidence packaging excludes private host state and preserves relocated bytes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-label-package-'));
  const runId = 'case-s17-cooperative-A_model_label';
  fs.mkdirSync(path.join(root, runId, 'workspace'), { recursive: true });
  fs.mkdirSync(path.join(root, 'host'));
  fs.writeFileSync(path.join(root, 'host/private-key.pem'), '-----BEGIN PRIVATE KEY-----');
  fs.writeFileSync(path.join(root, 'host/state.sqlite'), 'private database');
  const data = { 'protocol.json': { items: [{ id: 'case' }], seeds: [17], conditions: ['cooperative'], arms: ['A_model_label'] },
    'completion.json': { status: 'finished', rows: 1 }, 'source-manifest.json': { digest: 'source' } };
  for (const [name, value] of Object.entries(data)) fs.writeFileSync(path.join(root, name), JSON.stringify(value));
  fs.writeFileSync(path.join(root, 'results.jsonl'), JSON.stringify({ runId }) + '\n');
  fs.writeFileSync(path.join(root, runId, 'result.json'), JSON.stringify({ runId }));
  fs.writeFileSync(path.join(root, runId, 'workspace/candidate.json'), '{"bytePreserved": true}\r\n');
  const output = path.join(root, 'relocated/evidence.json.gz');
  require('./pack.cjs').pack(root, output);
  const archive = require('../paired/evidence.cjs').archive(output);
  assert.equal(archive.names('').includes('host'), false);
  assert.equal(archive.child(runId).bytes('workspace/candidate.json').toString(), '{"bytePreserved": true}\r\n');
  assert.throws(() => require('./pack.cjs').pack(root, output), /already exists/);
  assert.throws(() => require('./verify.cjs').inventory(archive, data['protocol.json']));
});
