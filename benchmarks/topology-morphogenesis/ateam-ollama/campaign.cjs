'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const data = require('../regime-change-task-set.json');

const models = ['qwen3.5:9b', 'llama3.1:8b'];
const seed = 104729;
const sha = value => createHash('sha256').update(value).digest('hex');
const ranked = salt => (a, b) => sha(salt + a).localeCompare(sha(salt + b));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function tasks(family) {
  const ids = data.tasks.filter(t => t.split === 'holdout' && t.id.startsWith('rc-' + family + '-'))
    .map(t => t.id).sort(ranked(seed));
  assert.ok(ids.length >= 4);
  return ids.slice(0, 4);
}

function schedule() {
  const ids = ['cap', 'dag', 'enum'].flatMap(tasks).sort(ranked('order'));
  return models.flatMap((model, m) => ids.map((id, i) => ({
    model, id, seed, pair: m * ids.length + i + 1,
    arms: (m + i) % 2 ? ['control', 'adaptive'] : ['adaptive', 'control']
  })));
}

function save(file, value) {
  const bytes = JSON.stringify(value, null, 2);
  fs.writeFileSync(file, bytes, { flag: 'wx' });
  return sha(bytes);
}

async function metadata(route) {
  const { endpoint } = require('./model.cjs');
  const res = await fetch(endpoint + route, { signal: AbortSignal.timeout(10000), redirect: 'error' });
  assert.ok(res.ok, 'Ollama HTTP ' + res.status);
  return res.json();
}

async function installedModels() {
  const tags = await metadata('tags');
  return models.map(model => {
    const tag = tags.models.find(item => item.name === model);
    assert.ok(tag?.digest, 'Missing local model ' + model);
    return tag.digest;
  });
}

function configure(mode, directory) {
  if (!['json', 'structured'].includes(mode) || !directory) {
    throw Error('Usage: node campaign.cjs <json|structured> <new-output-directory>');
  }
  assert.equal(fs.realpathSync(process.cwd()), fs.realpathSync(path.resolve(__dirname, '../../..')));
  fs.mkdirSync(directory);
  process.env.NODE_ENV = 'test';
  process.env.GENOS_TEST_MODE = '1';
  process.env.GENOS_TEST_RUN_ROOT = path.resolve(directory, 'tmp');
  fs.mkdirSync(process.env.GENOS_TEST_RUN_ROOT);
}

async function runPair(plan, pair, directory) {
  const { trial } = require('./team.cjs');
  const { arms, ...spec } = pair;
  for (const arm of arms) {
    const result = await trial({ ...spec, arm, structured: plan.mode === 'structured' });
    const file = String(pair.pair).padStart(2, '0') + '-' + arm + '.json';
    const hash = save(path.join(directory, file), result);
    const summary = { file, sha: hash, model: pair.model, id: pair.id, arm, ok: result.success,
      status: result.status, transition: result.transition, calls: result.calls.length,
      tokens: result.tokens, ms: result.elapsedMs, reason: result.grade?.reason || result.error?.slice(0, 200) };
    fs.appendFileSync(path.join(directory, 'runs.jsonl'), JSON.stringify(summary) + '\n');
    console.log(JSON.stringify(summary));
  }
}

async function main(mode, directory) {
  configure(mode, directory);
  const { infer, limit, output } = require('./model.cjs');
  const files = ['campaign.cjs', 'team.cjs', 'model.cjs', '../regime-change-task-set.json',
    '../holdout-oracles/regime-change-oracles.cjs'];
  const plan = { created: new Date().toISOString(), head: git('rev-parse', 'HEAD'),
    status: git('status', '--porcelain'), models, digests: await installedModels(), node: process.version,
    ollama: await metadata('version'), mode, pairs: schedule(), budget: { limit, output, perArmMs: 180000 },
    files: Object.fromEntries(files.map(f => [f, sha(fs.readFileSync(path.join(__dirname, f)))])) };
  console.log('PLAN', save(path.join(directory, 'plan.json'), plan));
  for (const model of models) {
    const warm = await infer({ model, seed }, 'Retourne un JSON avec ok égal à true.', AbortSignal.timeout(120000));
    save(path.join(directory, 'warm-' + models.indexOf(model) + '.json'), warm);
    for (const pair of plan.pairs.filter(p => p.model === model)) await runPair(plan, pair, directory);
  }
  const digests = await installedModels();
  assert.deepEqual(digests, plan.digests);
  save(path.join(directory, 'end.json'), { time: new Date().toISOString(), head: git('rev-parse', 'HEAD'), digests });
}

if (require.main === module) main(...process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { schedule, sha, configure, runPair };
