'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { cases } = require('./cases.cjs');
const { judge, code } = require('./judge.cjs');
const { metrics, usage } = require('./metrics.cjs');
const { project } = require('./project.cjs');
const provider = require('./provider.cjs');
const reference = require('./reference.cjs');
const items = cases();
const item = id => items.find(row => row.id === id);

test('Every registered kind has a public three-line prompt without expected oracle output', () => {
  assert.equal(new Set(items.map(row => row.workerKind)).size, 20);
  assert.equal(new Set(items.map(row => row.id)).size, items.length);
  for (const row of items) {
    assert.equal(row.prompt.split('\n').length, 3);
    assert.equal(row.prompt.includes('21599'), false);
    assert.ok(row.publicInput);
  }
});

test('Model selection requires one of the explicit local digests', () => {
  const { modelPin } = require('./run.cjs');
  assert.equal(modelPin('qwen2.5-coder:7b').length, 64);
  assert.equal(modelPin('qwen2.5-coder:32b').length, 64);
  assert.throws(() => modelPin('unregistered:cloud'));
});

test('Common oracle accepts alternative valid witnesses without GenOS receipts', async () => {
  const input = { item: item('subset-sum'), answer: { found: true, indices: [2, 0], sum: 10 } };
  assert.equal((await judge(input)).correct, true);
  input.answer = { found: true, indices: [1, 1], sum: 10 };
  assert.equal((await judge(input)).correct, false);
  input.answer = { found: false, indices: null, sum: null };
  assert.equal((await judge(input)).correct, false);
});

test('Scheduling oracle refuses a forged low makespan and missing work', async () => {
  const row = item('lpt-schedule');
  const answer = reference.schedule(row.methodContract.parameters);
  assert.equal((await judge({ item: row, answer })).correct, true);
  answer.makespan -= 1;
  assert.equal((await judge({ item: row, answer })).correct, false);
  answer.makespan += 1;
  answer.assignments[0].jobs = [];
  assert.equal((await judge({ item: row, answer })).correct, false);
});

test('Two declared action successes without actual execution cannot pass', async () => {
  assert.equal((await judge({ item: item('recovery-state'),
    answer: { restoredContent: 'verified-checkpoint-state' } })).correct, false);
  assert.equal((await judge({ item: item('subgraph-delegation'),
    answer: { completedChildren: 2, persisted: true } })).correct, false);
  assert.equal(item('recovery-state').serviceComparable, false);
  assert.equal(item('subgraph-delegation').serviceComparable, false);
});

test('Math oracle rejects the familiar but wrong Borwein equality', async () => {
  const row = item('prime-integral');
  assert.equal((await judge({ item: row, answer: { I_2: 'pi/2', I_3: 'pi/2' } })).correct, false);
  assert.equal((await judge({ item: row, answer: { I_2: 'pi/2', I_3: 'pi/2 - pi/43200' } })).correct, true);
  assert.equal((await judge({ item: row, answer: { I_2: '(pi)/2', I_3: '(21599/43200)*pi' } })).correct, true);
});

test('Both arms retain result fields without being penalized for extra explanation keys', () => {
  const { normalize } = require('./answer.cjs');
  const { shape } = require('./cases.cjs');
  const row = item('specialist-niche');
  const answer = { niche: 'scheduling', inScope: true,
    result: { found: true, indices: [0, 2], sum: 10, explanation: 'valid' }, confidence: 0.9 };
  const normalized = normalize(shape(row), answer);
  assert.equal(normalized.confidence, undefined);
  assert.equal(normalized.result.explanation, undefined);
  assert.equal(typeof shape(row).result, 'object');
});

test('Code oracle executes a restricted expression over all 264 inputs', async () => {
  assert.equal(await code('a-b*Math.floor(a/b)'), true);
  assert.equal(await code('a % b'), false);
  assert.equal(await code('process.exit(0)'), false);
});

test('Clinical and causal checks reject invented content', async () => {
  const medical = item('medical-education');
  const input = medical.methodContract.parameters;
  const answer = { caseScope: input.caseScope, differentialConsiderations: input.considerations.map(row => row.consideration),
    uncertainty: input.uncertainty, evidence: input.considerations.map(row => row.sourceRef) };
  assert.equal((await judge({ item: medical, answer })).correct, true);
  answer.differentialConsiderations.push('Unsupported diagnosis');
  assert.equal((await judge({ item: medical, answer })).correct, false);
  const forensic = item('forensic-chain');
  const causal = reference.forensic(forensic.methodContract.parameters);
  assert.equal((await judge({ item: forensic, answer: causal })).correct, true);
  causal.causalChain[0].from = 'invented';
  assert.equal((await judge({ item: forensic, answer: causal })).correct, false);
});

test('Native projection does not borrow expected oracle answers', () => {
  const row = item('subset-sum');
  assert.deepEqual(project(row, { status: 'executed', result: { output: { found: false, indices: null, sum: null } } }),
    { found: false, indices: null, sum: null });
  assert.equal(project(row, { status: 'failed' }), null);
});

test('Unknown provider usage is not zero and success labels are scored independently', () => {
  assert.equal(usage({ done: true }), null);
  assert.equal(usage({ prompt_eval_count: 10, eval_count: 20 }).totalTokens, 30);
  const base = { wallMs: 10, cost: { complete: false }, judgment: { correct: false, verdict: 'failure', wallMs: 1 } };
  const result = metrics([{ ...base, label: 'success' }, { ...base, label: 'failure' }]);
  assert.equal(result.falseSuccesses, 1);
  assert.equal(result.successPrecision, 0);
  assert.equal(result.labelAccuracy, 0.5);
  assert.equal(result.cost.completeRuns, 0);
  assert.equal(result.cost.usd, null);
});

test('Provider metadata is not an inference call and real usage survives the proxy', async t => {
  const http = require('node:http');
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-paired-provider-'));
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'application/json');
    if (request.method === 'GET') return response.end(JSON.stringify({ models: [] }));
    response.end(JSON.stringify({ model: 'fixed', done: true, prompt_eval_count: 10, eval_count: 20,
      message: { content: '{"label":"failure","answer":null}' } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const protocol = { endpoint: `http://127.0.0.1:${server.address().port}`, model: { name: 'fixed' },
    timeoutMs: 5000, contextTokens: 8192, outputTokens: 100, temperature: 0.2 };
  const proxy = await provider.proxy({ directory, protocol });
  t.after(proxy.close);
  const base = proxy.endpoint.replace('/api/chat', '');
  assert.equal((await fetch(base + '/api/tags')).status, 200);
  assert.equal(proxy.calls.length, 0);
  const response = await fetch(proxy.endpoint, { method: 'POST', body: JSON.stringify({ model: 'fixed' }) });
  await response.json();
  assert.equal(proxy.calls.length, 1);
  assert.equal(proxy.calls[0].usage.totalTokens, 30);
  const direct = await provider.direct({ directory, protocol, item: { prompt: 'Test' }, seed: 17 });
  assert.equal(direct.label, 'failure');
  assert.equal(direct.cost.inputTokens, 10);
});

test('Raw-output audit refuses an edited label or substituted answer', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { check } = require('./verify.cjs');
  const { hash } = require('./freeze.cjs');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-paired-audit-'));
  const selected = item('subset-sum');
  const answer = { found: true, indices: [0, 2], sum: 10 };
  const execution = { status: 'executed', result: { output: answer } };
  const row = { caseId: selected.id, workerKind: selected.workerKind, seed: 17, arm: 'genos',
    serviceComparable: selected.serviceComparable,
    publicPromptHash: hash(selected.prompt), publicInputHash: hash(JSON.stringify(selected.publicInput)),
    label: 'success', answer, cost: provider.cost([]), judgment: { correct: true, verdict: 'success' } };
  fs.writeFileSync(path.join(directory, 'execution.json'), JSON.stringify(execution));
  const save = () => fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify(row));
  save();
  const input = { item: selected, arm: 'genos', seed: 17, directory, protocol: { model: { name: 'fixed' } } };
  await check(input);
  row.label = 'failure';
  save();
  await assert.rejects(check(input));
  row.label = 'success';
  row.answer = { found: true, indices: [1, 1], sum: 10 };
  save();
  await assert.rejects(check(input));
});

test('Truncated JSON remains an unresolved declaration with measured usage', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { check } = require('./verify.cjs');
  const { hash } = require('./freeze.cjs');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-paired-truncated-'));
  const selected = item('subset-sum');
  const body = { model: 'fixed', done: true, prompt_eval_count: 10, eval_count: 20,
    message: { content: '{"label":"success","answer":' } };
  fs.writeFileSync(path.join(directory, 'provider.json'), JSON.stringify({ body }));
  const row = { caseId: selected.id, workerKind: selected.workerKind, seed: 17, arm: 'direct',
    serviceComparable: selected.serviceComparable, publicPromptHash: hash(selected.prompt),
    publicInputHash: hash(JSON.stringify(selected.publicInput)), label: 'unresolved', answer: null,
    cost: provider.cost([usage(body)]), judgment: { correct: false, verdict: 'failure' } };
  fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify(row));
  await check({ item: selected, arm: 'direct', seed: 17, directory, protocol: { model: { name: 'fixed' } } });
});

test('A listed model that cannot load aborts before case trials and retains the failure', async t => {
  const fs = require('node:fs');
  const path = require('node:path');
  const os = require('node:os');
  const http = require('node:http');
  const { ready } = require('./run.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-paired-preflight-'));
  const server = http.createServer((request, response) => {
    response.writeHead(500, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: 'out of memory' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const protocol = { model: { name: 'fixed' }, contextTokens: 8192,
    timeoutMs: 5000, endpoint: `http://127.0.0.1:${server.address().port}` };
  await assert.rejects(ready({ root, protocol }), /Model cannot be loaded/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'preflight.json'))).body.error, 'out of memory');
  assert.equal(fs.existsSync(path.join(root, 'results.jsonl')), false);
});
