'use strict';

const assert = require('node:assert/strict');
const repair = require('../src/services/workerCodeTestRepair');
const limits = require('../src/services/workerInferenceLimits');

function mission(attempts) {
  return { role: 'implementation', workerKind: 'bounded_worker', prompt: 'Repair the assigned expression.',
    timeoutMs: 10000, executionBudget: { tokens: 9600, latencyMs: 10000 },
    executionPolicy: { inferenceLimits: { attempts, outputTokens: 1024, testRepairOnly: true } } };
}

function failed(code = 'WORKER_TESTS_FAILED') {
  return Object.assign(new Error('Visible test failed'), { code, usage: { tokens: 3400 },
    proposal: { tests: [{ command: 'npm test', exitCode: 1, stderr: '{"a":-16,"b":3}: -1 !== 2' }],
      failedPatchContents: [{ path: 'src/answer.gexpr', content: 'a % b' }] } });
}

async function boundedRepair() {
  const seen = [];
  const result = await repair.run({ mission: mission(2), runAttempt: async current => {
    seen.push(current);
    if (seen.length === 1) throw failed();
    assert.equal(current.executionBudget.tokens, 6200);
    assert.match(current.prompt, /-1 !== 2/);
    assert.match(current.prompt, /a % b/);
    assert.deepEqual(current.executionPolicy.inferenceLimits, mission(2).executionPolicy.inferenceLimits);
    return 'verified by the test fixture';
  } });
  assert.equal(result, 'verified by the test fixture');
  assert.equal(seen.length, 2);
  let calls = 0;
  await assert.rejects(repair.run({ mission: mission(2), runAttempt: async () => {
    calls += 1; throw failed();
  } }), { code: 'WORKER_TESTS_FAILED' });
  assert.equal(calls, 2, 'Never make a third attempt');
}

async function noSpuriousRetry() {
  for (const code of ['WORKER_OUTPUT_SCHEMA_VIOLATION', 'MODEL_UNAVAILABLE', 'WORKER_TEST_ENVIRONMENT_FAILED']) {
    let calls = 0;
    await assert.rejects(repair.run({ mission: mission(2), runAttempt: async () => {
      calls += 1; throw failed(code);
    } }), { code });
    assert.equal(calls, 1);
  }
  let calls = 0;
  await assert.rejects(repair.run({ mission: mission(1), runAttempt: async () => {
    calls += 1; throw failed();
  } }), { code: 'WORKER_TESTS_FAILED' });
  assert.equal(calls, 1);
  calls = 0;
  await repair.run({ mission: mission(2), runAttempt: async () => { calls += 1; return 'first pass'; } });
  assert.equal(calls, 1, 'Do not force a second call after success');
}

function sealedPolicy() {
  const original = mission(2);
  const changed = structuredClone(original);
  changed.executionPolicy.inferenceLimits.testRepairOnly = false;
  assert.throws(() => limits.assertAuthority(limits.authorityBinding(original), changed),
    { code: 'EXECUTION_AUTHORITY_CONTEXT_CHANGED' });
  changed.executionPolicy.inferenceLimits.testRepairOnly = 'true';
  assert.throws(() => limits.resolve(changed), { code: 'WORKER_INFERENCE_LIMIT_INVALID' });
  const closed = require('../src/services/agentRecovery/testOnlyRecovery').decision(original);
  assert.equal(closed.retry, false);
  assert.equal(closed.terminal, true);
  assert.equal(require('../src/services/agentRecovery/testOnlyRecovery').decision({}), null);
}

module.exports = async function check() {
  const original = process.env.GENOS_ALLOW_LOCAL_CODE_WORKERS;
  process.env.GENOS_ALLOW_LOCAL_CODE_WORKERS = '1';
  try { await boundedRepair(); await noSpuriousRetry(); sealedPolicy(); }
  finally {
    if (original === undefined) delete process.env.GENOS_ALLOW_LOCAL_CODE_WORKERS;
    else process.env.GENOS_ALLOW_LOCAL_CODE_WORKERS = original;
  }
};
