'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { test } = require('node:test');

test('Actual native missions enforce one test-guided correction and preserve its public diagnostics', async t => {
  let generated = 0;
  let forceFailure = false;
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json');
    if (request.method === 'GET') {
      response.end(JSON.stringify({ version: 'controlled-test', models: [{ name: 'qwen2.5-coder:7b',
        model: 'qwen2.5-coder:7b', digest: require('./protocol.json').model.digest, size: 1 }] })); return;
    }
    generated += 1;
    const expression = forceFailure || generated === 1 ? 'a % b' : '((a % b) + b) % b';
    const proposal = { format: 'genos.file-replacement/v1', patches: [{ path: 'src/answer.gexpr', content: expression }],
      tests: ['npm test'], evidence: 'Run the actual immutable public test.' };
    response.end(JSON.stringify({ model: 'qwen2.5-coder:7b', done: true, done_reason: 'stop',
      message: { role: 'assistant', content: JSON.stringify(proposal) }, prompt_eval_count: 100,
      eval_count: 50, total_duration: 1000000, load_duration: 0 }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gcr-runtime-'));
  const protocol = { ...require('./protocol.json'), endpoint: `http://127.0.0.1:${server.address().port}`,
    items: require('../paired/cases.cjs').cases().filter(item => item.id === 'bounded-code'),
    toolchain: { executable: process.env.GENOS_LEAN_EXECUTABLE || 'lean', version: 'unused' } };
  const previous = [process.env.GENOS_COMPLIANCE_CODE_ATTEMPTS, process.env.GENOS_COMPLIANCE_CODE_SEED];
  try {
    for (const mode of [...protocol.modes, { id: 'one_repair_fails', attempts: 2 }]) {
      generated = 0;
      forceFailure = mode.id === 'one_repair_fails';
      const row = await require('./trial.cjs').run({ root, protocol, mode, seed: 17,
        source: { destination: path.resolve(__dirname, '../../..') } });
      assert.equal(row.cost.providerCalls, mode.attempts);
      const passed = mode.id === 'one_repair';
      assert.equal(row.label, passed ? 'success' : 'failure');
      assert.equal(row.judgment.correct, passed);
      assert.equal(row.nativeVerified, passed);
      await require('./verify.cjs').check({ row, mode, protocol, item: protocol.items[0],
        files: require('../paired/evidence.cjs').directory(path.join(root, row.runId)), integrityOnly: false });
    }
  } finally {
    for (const [index, key] of ['GENOS_COMPLIANCE_CODE_ATTEMPTS', 'GENOS_COMPLIANCE_CODE_SEED'].entries()) {
      if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index];
    }
  }
});
