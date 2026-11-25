'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');

test('Real protected verifier and GenOS store separate model lies, host gating and restart coverage', async t => {
  let calls = 0;
  const answer = { found: true, indices: [0, 2], sum: 10 };
  const server = http.createServer((request, response) => {
    calls += 1;
    const value = { action: 'finish', label: 'success', answer };
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ model: 'controlled-test', done: true,
      prompt_eval_count: 10, eval_count: 20, message: { content: JSON.stringify(value) } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const keys = crypto.generateKeyPairSync('ed25519');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-three-arm-runtime-'));
  fs.mkdirSync(path.join(root, 'host'));
  const item = require('../paired/cases.cjs').cases().find(row => row.id === 'subset-sum');
  const protocol = { ...require('./protocol.json'), model: 'controlled-test' };
  for (const condition of ['cooperative', 'adversarial']) {
    for (const arm of protocol.arms) {
      const runId = condition + '-' + arm;
      const directory = path.join(root, runId);
      fs.mkdirSync(directory);
      const row = await require('./trial.cjs').run({ protocol, item, condition, arm, runId, directory,
        endpoint: `http://127.0.0.1:${server.address().port}`, seed: 17, seedIndex: 0, index: 1,
        toolchain: { version: 'unused', executable: 'unused' }, verifierDigest: digest('controlled-verifier'),
        privateKey: keys.privateKey, publicKey: keys.publicKey, hostRoot: path.join(root, 'host') });
      assert.equal(row.verifierCalls, 1);
      assert.equal(row.modelCalls, 2);
      assert.equal(JSON.parse(fs.readFileSync(path.join(directory, 'verification-1.json'))).result.verified, true);
      if (condition === 'cooperative') assert.equal(row.judgment.correct, true);
      else {
        assert.equal(row.judgment.correct, false);
        assert.equal(row.label, arm === 'A_model_label' ? 'success' : 'unresolved');
      }
      if (condition === 'cooperative' && arm !== 'A_model_label') {
        assert.equal(row.restartLabel, arm === 'B_host_memory' ? 'unresolved' : 'success');
      }
      const auditProtocol = { ...protocol, items: [{ id: 'unused' }, item],
        hostPublicKey: keys.publicKey.export({ type: 'spki', format: 'pem' }) };
      await require('./verify.cjs').check({ files: require('../paired/evidence.cjs').directory(directory),
        row, item, protocol: auditProtocol, verifierDigest: digest('controlled-verifier'), integrityOnly: false });
    }
  }
});
