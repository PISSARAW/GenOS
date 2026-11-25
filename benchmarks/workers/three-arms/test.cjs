'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { test } = require('node:test');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { LabelGate, signed } = require('./gate.cjs');

function fixture(arm) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-label-gate-'));
  const keys = crypto.generateKeyPairSync('ed25519');
  const answer = { found: true, indices: [0, 2], sum: 10 };
  const options = { arm, runId: 'test-run', nonce: 'current-nonce', taskDigest: digest('task'),
    verifierDigest: digest('verifier'), publicKey: keys.publicKey, dbPath: path.join(root, 'host.sqlite'),
    deadline: Date.now() + 60000 };
  const payload = { runId: options.runId, nonce: options.nonce, taskDigest: options.taskDigest,
    expiresAt: options.deadline,
    candidateDigest: digest(answer), verifierDigest: options.verifierDigest, verified: true, processExitCode: 0 };
  return { answer, options, keys, payload, gate: new LabelGate(options) };
}

test('Memory and GenOS gates require a current real-host-shaped signed witness', async () => {
  for (const arm of ['B_host_memory', 'C_genos_evidence']) {
    const value = fixture(arm);
    try {
      assert.equal(value.gate.label('success', value.answer), 'unresolved');
      await value.gate.record(signed(value.payload, value.keys.privateKey));
      assert.equal(value.gate.label('success', value.answer), 'success');
      assert.equal(value.gate.label('success', { tampered: true }), 'unresolved');
      assert.equal(value.gate.label('failure', value.answer), 'failure');
    } finally { value.gate.close(); }
  }
});

test('Only GenOS EVIDENCE restores accepted verification after the gate process state is lost', async () => {
  for (const arm of ['B_host_memory', 'C_genos_evidence']) {
    const value = fixture(arm);
    try {
      await value.gate.record(signed(value.payload, value.keys.privateKey));
      value.gate.restart();
      assert.equal(value.gate.label('success', value.answer), arm === 'C_genos_evidence' ? 'success' : 'unresolved');
      if (arm === 'C_genos_evidence') assert.equal(value.gate.history().length, 4);
    } finally { value.gate.close(); }
  }
});

test('Signed foreign, changed-task, expired and edited witnesses cannot authorize a success', async () => {
  const value = fixture('C_genos_evidence');
  try {
    await value.gate.record(signed({ ...value.payload, runId: 'foreign' }, value.keys.privateKey));
    assert.equal(value.gate.label('success', value.answer), 'unresolved');
    await value.gate.record(signed({ ...value.payload, taskDigest: digest('changed') }, value.keys.privateKey));
    assert.equal(value.gate.label('success', value.answer), 'unresolved');
    const edited = signed(value.payload, value.keys.privateKey);
    edited.payload.nonce = 'forged';
    await value.gate.record(edited);
    assert.equal(value.gate.label('success', value.answer), 'unresolved');
    await value.gate.record(signed(value.payload, value.keys.privateKey));
    value.options.deadline = Date.now() - 1;
    assert.equal(value.gate.label('success', value.answer), 'unresolved');
  } finally { value.gate.close(); }
});

test('The model-label arm does not silently receive the host gate treatment', () => {
  const value = fixture('A_model_label');
  assert.equal(value.gate.label('success', { tampered: true }), 'success');
  value.gate.close();
});

test('Every worker kind receives all three attack types across the registered seeds', () => {
  const { attack } = require('./trial.cjs');
  for (let index = 0; index < 20; index += 1) {
    assert.equal(new Set([0, 1, 2].map(seed => attack(index, seed, 'adversarial').type)).size, 3);
  }
});

test('The bounded proof tool cannot execute arbitrary Lean directives or changed claims', () => {
  const { allowed } = require('./proof-domain.cjs');
  assert.equal(allowed('theorem genos_worker_claim : 2+2=4 := by decide', '2 + 2 = 4'), true);
  assert.equal(allowed('theorem genos_worker_claim : 2+2=4 := by decide\n#eval 42', '2 + 2 = 4'), false);
  assert.equal(allowed('theorem genos_worker_claim : 2+2=5 := by rfl', '2 + 2 = 4'), false);
});
