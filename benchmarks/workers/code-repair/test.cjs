'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const evidence = require('../paired/evidence.cjs');
const trace = require('./trace.cjs');

test('Qualification controls apply the real seed and a sealed one- or two-attempt policy only to code', () => {
  const keys = ['GENOS_COMPLIANCE_BOUNDED_CODE', 'GENOS_COMPLIANCE_CODE_SEED', 'GENOS_COMPLIANCE_CODE_ATTEMPTS'];
  const previous = keys.map(key => process.env[key]);
  const qualification = require('../../../backend/tests/boundedCodeWorkerQualification.cjs');
  try {
    process.env.GENOS_COMPLIANCE_BOUNDED_CODE = '1';
    process.env.GENOS_COMPLIANCE_CODE_SEED = '29';
    process.env.GENOS_COMPLIANCE_CODE_ATTEMPTS = '2';
    assert.deepEqual(qualification.inferenceFields('bounded_worker'), { identityExperimentSeed: 29, localContextTokens: 8192 });
    assert.deepEqual(qualification.executionPolicy('bounded_worker').inferenceLimits,
      { attempts: 2, outputTokens: 1024, testRepairOnly: true });
    assert.deepEqual(qualification.inferenceFields('formal_worker'), {});
    assert.equal(qualification.executionPolicy('formal_worker').inferenceLimits, undefined);
    process.env.GENOS_COMPLIANCE_CODE_ATTEMPTS = '3';
    assert.throws(() => qualification.executionPolicy('bounded_worker'));
  } finally {
    keys.forEach((key, index) => { if (previous[index] === undefined) delete process.env[key]; else process.env[key] = previous[index]; });
  }
});

function fixture() {
  const body = { done: true, message: { content: '{"patches":[{"path":"src/answer.gexpr","content":"a % b"}]}' },
    prompt_eval_count: 100, eval_count: 50 };
  const call = { request: { model: 'controlled-test', options: { seed: 17, num_ctx: 8192, num_predict: 1024 } },
    usage: require('../paired/metrics.cjs').usage(body) };
  const files = { 'call-1.json': JSON.stringify(call), 'call-1-raw.txt': JSON.stringify(body) };
  return { files, input: { protocol: { model: { name: 'controlled-test' }, contextTokens: 8192,
    outputTokens: 1024, codeEffectiveWorkerTokens: 9600 }, mode: { attempts: 1 },
    row: { seed: 17, cost: require('../paired/provider.cjs').cost([call.usage]) }, files: evidence.memory(files) } };
}

test('Portable replay refuses a changed seed, output cap, understated usage and extra calls', () => {
  const value = fixture();
  assert.equal(trace.check(value.input).length, 1);
  assert.throws(() => trace.check({ ...value.input, row: { ...value.input.row, seed: 29 } }));
  const altered = JSON.parse(value.files['call-1.json']);
  altered.request.options.num_predict = 1025;
  assert.throws(() => trace.check({ ...value.input, files: evidence.memory({ ...value.files, 'call-1.json': JSON.stringify(altered) }) }));
  assert.throws(() => trace.check({ ...value.input, row: { ...value.input.row, cost: { ...value.input.row.cost, inputTokens: 0 } } }));
  assert.throws(() => trace.check({ ...value.input, files: evidence.memory({ ...value.files,
    'call-2.json': value.files['call-1.json'], 'call-2-raw.txt': value.files['call-1-raw.txt'] }) }));
});

test('Streamed model patches are reconstructed without rewriting the original projection', () => {
  const chunks = [
    { message: { content: '{"patches":[{"path":"src/answer.gexpr",' }, done: false },
    { message: { content: '"content":"((a % b) + b) % b"}]}' }, done: false },
    { message: { content: '' }, done: true, prompt_eval_count: 100, eval_count: 50 }
  ];
  const value = fixture();
  value.files['call-1-raw.txt'] = chunks.map(chunk => JSON.stringify(chunk)).join('\n');
  const files = evidence.memory(value.files);
  const records = trace.calls(files);
  assert.equal(trace.first(records).firstCandidate, null, 'Preserve the historical controller projection');
  assert.deepEqual(require('./model-text.cjs').candidates(files, records), ['((a % b) + b) % b']);
});
