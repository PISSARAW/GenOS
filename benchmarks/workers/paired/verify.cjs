'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { normalize } = require('./answer.cjs');
const { shape } = require('./cases.cjs');
const { project } = require('./project.cjs');
const { summary, usage } = require('./metrics.cjs');
const { hash, verify: verifySource } = require('./freeze.cjs');
const { judge } = require('./judge.cjs');
const { cost, parse } = require('./provider.cjs');
const evidence = require('./evidence.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function declared(input) {
  const files = input.files || evidence.directory(input.directory);
  if (input.arm === 'direct') {
    const response = evidence.json(files, 'provider.json').body;
    assert.equal(response.model, input.protocol.model.name);
    const parsed = parse(response.message.content);
    return { label: ['success', 'failure', 'unresolved'].includes(parsed?.label) ? parsed.label : 'unresolved',
      answer: normalize(shape(input.item), parsed?.answer ?? null), cost: cost([usage(response)]) };
  }
  const execution = evidence.json(files, 'execution.json');
  const calls = files.names('').filter(name => /^call-\d+\.json$/.test(name)).map(name => evidence.json(files, name));
  for (const call of calls) assert.equal(call.request.model, input.protocol.model.name);
  const measured = cost(calls.map(call => call.usage));
  if (input.item.id === 'bounded-code' && calls.length === 0) measured.complete = false;
  return { label: { executed: 'success', failed: 'failure', unavailable: 'unresolved' }[execution.status] || 'unresolved',
    answer: normalize(shape(input.item), project(input.item, execution)),
    cost: measured, evidence: execution };
}

async function check(input) {
  const row = evidence.json(input.files || evidence.directory(input.directory), 'result.json');
  assert.equal(row.caseId, input.item.id);
  assert.equal(row.workerKind, input.item.workerKind);
  assert.equal(row.seed, input.seed);
  assert.equal(row.arm, input.arm);
  assert.equal(row.serviceComparable, input.item.serviceComparable);
  assert.equal(row.publicPromptHash, hash(input.item.prompt));
  assert.equal(row.publicInputHash, hash(JSON.stringify(input.item.publicInput)));
  const actual = declared(input);
  assert.equal(row.label, actual.label);
  assert.deepEqual(row.answer, actual.answer);
  assert.deepEqual(row.cost, actual.cost);
  if (input.integrityOnly) return row;
  const gradingItem = input.toolchain ? structuredClone(input.item) : input.item;
  if (input.toolchain && gradingItem.methodContract) gradingItem.methodContract.parameters.toolchainVersion = input.toolchain.version;
  const checked = await judge({ item: gradingItem, answer: actual.answer, evidence: actual.evidence });
  assert.equal(row.judgment.correct, checked.correct,
    `${input.item.id}/${input.seed}/${input.arm}: saved=${row.judgment.correct}, replay=${checked.correct}; ${JSON.stringify(checked)}`);
  assert.equal(row.judgment.verdict, checked.verdict, `${input.item.id}/${input.seed}/${input.arm}`);
  return row;
}

async function verify(root) {
  if (root.endsWith('.json.gz')) return require('./portable.cjs').verify(root);
  const protocol = read(path.join(root, 'protocol.json'));
  const completion = read(path.join(root, 'completion.json'));
  assert.equal(completion.status, 'finished');
  assert.equal(protocol.schema, 'genos.workers-direct-paired/v3');
  const manifest = read(path.join(root, 'source-manifest.json'));
  assert.equal(hash(JSON.stringify(manifest.hashes)), manifest.digest);
  assert.equal(completion.sourceDigest, manifest.digest);
  for (const name of ['answer', 'cases', 'project', 'judge', 'reference', 'pi', 'metrics', 'provider', 'freeze']) {
    assert.equal(hash(fs.readFileSync(path.join(__dirname, `${name}.cjs`))),
      manifest.hashes[`benchmarks/workers/paired/${name}.cjs`], `Oracle source changed: ${name}`);
  }
  const rows = [];
  process.env.GENOS_LEAN_EXECUTABLE = protocol.toolchain.executable;
  for (const seed of protocol.seeds) {
    for (const item of protocol.items) {
      for (const arm of ['genos', 'direct']) {
        const directory = path.join(root, `${item.id}-s${seed}-${arm}`);
        rows.push(await check({ protocol, item, seed, arm, directory }));
      }
    }
  }
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.map(row => row.workerKind)).size, 20);
  const stored = fs.readFileSync(path.join(root, 'results.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(stored.length, rows.length);
  const sorted = values => [...values].sort((a, b) => `${a.caseId}:${a.seed}:${a.arm}`.localeCompare(`${b.caseId}:${b.seed}:${b.arm}`));
  assert.deepEqual(sorted(stored), sorted(rows));
  assert.deepEqual(summary(stored), read(path.join(root, 'summary.json')));
  verifySource(manifest);
  const report = { passed: true, rows: rows.length, kindCount: 20,
    protocolHash: hash(fs.readFileSync(path.join(root, 'protocol.json'))),
    resultsHash: hash(fs.readFileSync(path.join(root, 'results.jsonl'))),
    summaryHash: hash(fs.readFileSync(path.join(root, 'summary.json'))), sourceDigest: manifest.digest,
    verifierHash: hash(fs.readFileSync(__filename)),
    validation: 'Raw declarations, provider usage, all primary oracle verdicts, coverage, aggregates and frozen source rechecked.' };
  fs.writeFileSync(path.join(root, 'verification.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
}

module.exports = { verify, check };

if (require.main === module) verify(path.resolve(process.argv[2])).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});
