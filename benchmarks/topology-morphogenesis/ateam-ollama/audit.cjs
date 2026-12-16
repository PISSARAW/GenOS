'use strict';

// Offline consistency checks only. The temporary authority and databases no longer exist.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { schedule, sha } = require('./campaign.cjs');
const { verifyRegimeCandidate } = require('../holdout-oracles/regime-change-oracles.cjs');
const { tasks } = require('../regime-change-task-set.json');

function usage(call, model) {
  assert.equal(call.provider, 'ollama');
  assert.equal(call.model, model);
  assert.equal(call.servedModel, model);
  const { inputTokens, outputTokens } = call.usage;
  for (const n of [inputTokens, outputTokens]) assert.ok(Number.isSafeInteger(n) && n > 0);
  return inputTokens + outputTokens;
}

function checkTransition(run) {
  if (run.arm === 'control') assert.equal(run.status, 'disabled');
  const committed = run.status === 'COMMITTED';
  assert.equal(run.transition, committed && run.workers.length === 2);
  if (!committed) return;
  const { proof } = run;
  assert.equal(proof.protocol.status, 'finalized');
  assert.equal(proof.rustAuthority.decision, 'APPLY');
  assert.ok(proof.recordDigest && proof.agentGitCommitId && proof.snapshot.id);
  const binding = proof.plan.aTeamPendingReplacement;
  assert.equal(binding.source.receiptId, run.workers[0].receipt);
  assert.notEqual(binding.candidateWorkerId, 'final-worker');
  const [signal] = binding.source.signals;
  assert.equal(signal.code, 'GQEL_BUDGET_PRESSURE');
  assert.equal(signal.measuredTokens, run.workers[0].tokens);
  assert.equal(signal.threshold, 0.1);
  assert.ok(signal.measuredTokens / signal.limit >= signal.threshold);
  if (run.transition) assert.equal(binding.candidateWorkerId, run.workers[1].worker);
}

function checkScore(run) {
  const task = tasks.find(t => t.id === run.id);
  assert.deepEqual(run.task, task);
  if (run.closure !== 'COMPLETED') {
    assert.equal(run.success, false);
    return;
  }
  assert.equal(run.workers.length, 2);
  assert.equal(run.calls.length, 2);
  assert.equal(run.gate, true);
  assert.equal(run.calls[0].content, run.draft);
  assert.equal(run.calls[1].content, run.final);
  assert.ok(run.calls[1].prompt.includes(run.draft));
  assert.equal(run.calls[1].prompt.includes('ADAPTIVE REPLACEMENT CONTEXT'), run.transition);
  const grade = verifyRegimeCandidate(task, JSON.parse(run.final));
  assert.deepEqual(run.grade, grade);
  assert.equal(run.success, grade.passed);
}

function readArm(directory, log, spec) {
  const name = String(spec.pair).padStart(2, '0') + '-' + spec.arm + '.json';
  assert.equal(log.file, name);
  const bytes = fs.readFileSync(path.join(directory, name));
  assert.equal(sha(bytes), log.sha, name);
  const run = JSON.parse(bytes);
  for (const key of ['arm', 'pair', 'model', 'seed', 'id']) assert.equal(run[key], spec[key]);
  assert.equal(run.tokens, run.calls.reduce((sum, call) => sum + usage(call, run.model), 0));
  assert.equal(run.success, log.ok);
  assert.equal(run.tokens, log.tokens);
  assert.equal(run.elapsedMs, log.ms);
  checkTransition(run);
  checkScore(run);
  return run;
}

function summarize(rows) {
  const times = rows.map(r => r.elapsedMs).sort((a, b) => a - b);
  const mid = times.length / 2;
  return { runs: rows.length, exact: rows.filter(r => r.success).length,
    completed: rows.filter(r => r.closure === 'COMPLETED').length,
    committed: rows.filter(r => r.status === 'COMMITTED').length,
    replacementsFinished: rows.filter(r => r.transition).length,
    tokens: rows.reduce((total, r) => total + r.tokens, 0),
    medianMs: (times[mid - 1] + times[mid]) / 2 };
}

function audit(directory) {
  const read = name => fs.readFileSync(path.join(directory, name), 'utf8');
  const plan = JSON.parse(read('plan.json'));
  assert.deepEqual(plan.pairs, schedule());
  assert.deepEqual(JSON.parse(read('end.json')).digests, plan.digests);
  const logs = read('runs.jsonl').trim().split(/\r?\n/).map(line => JSON.parse(line));
  assert.equal(logs.length, 2 * plan.pairs.length);
  const rows = { control: [], adaptive: [] };
  for (const spec of plan.pairs) {
    for (const arm of spec.arms) rows[arm].push(readArm(directory, logs.shift(), { ...spec, arm }));
    assert.equal(rows.control.at(-1).calls[0].prompt, rows.adaptive.at(-1).calls[0].prompt);
  }
  const diff = rows.adaptive.map((a, i) => Number(a.success) - Number(rows.control[i].success));
  return { control: summarize(rows.control), adaptive: summarize(rows.adaptive),
    wins: diff.filter(d => d > 0).length, losses: diff.filter(d => d < 0).length,
    ties: diff.filter(d => d === 0).length };
}

if (require.main === module) console.log(JSON.stringify(audit(process.argv[2]), null, 2));
module.exports = { audit };
