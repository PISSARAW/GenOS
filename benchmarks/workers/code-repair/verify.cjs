'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const evidence = require('../paired/evidence.cjs');
const { hash } = require('../paired/freeze.cjs');
const { normalize } = require('../paired/answer.cjs');
const { shape } = require('../paired/cases.cjs');
const { project } = require('../paired/project.cjs');
const { summary } = require('./summary.cjs');
const trace = require('./trace.cjs');

function nativeMission(files) {
  const names = files.names('').filter(name => /^native-campaign-\d+\.json$/.test(name));
  assert.equal(names.length, 1);
  const result = evidence.json(files, names[0]).results.find(row => row.kind === 'bounded_worker');
  assert.ok(result?.result);
  return result.result;
}

function repairFeedback(input, records, mission) {
  const events = mission.codeCompletion.repairAttempts;
  assert.deepEqual(input.row.repairAttempts, events);
  assert.ok(events.length <= input.mode.attempts - 1);
  for (const event of events) {
    assert.equal(event.failureCode, 'WORKER_TESTS_FAILED');
    assert.equal(event.failedAttempt, 1);
    assert.ok(event.proposalTests.some(test => test.command === 'npm test' && test.exitCode !== 0));
  }
  if (records.length === 2) {
    assert.equal(events.length, 1);
    const stderr = events[0].proposalTests.find(test => test.stderr)?.stderr;
    assert.ok(stderr, 'Correction must have actual failing-test diagnostics');
    const request = records[1].request;
    const text = request.messages?.map(message => message.content).join('\n') || request.prompt;
    assert.ok(text.includes(stderr), 'The actual public test output must reach the correction call');
  }
}

function completion(input, mission, records) {
  const details = mission.codeCompletion;
  assert.deepEqual(input.row.effectiveBudgets, { parent: input.protocol.codeParentTokens, worker: input.protocol.codeEffectiveWorkerTokens });
  assert.deepEqual(details.tokenBudgets, input.row.effectiveBudgets);
  assert.equal(hash(Buffer.from(details.artifactContent)), details.artifact.contentHash);
  assert.equal(details.artifactContent.trim(), details.artifact.expression);
  assert.equal(input.row.nativeVerified, mission.passed === true && details.verified === true
    && details.nativeOracle?.accepted === true);
  if (input.row.label !== 'success') return;
  assert.equal(details.verified, true);
  assert.equal(input.row.nativeVerified, true);
  assert.ok(details.tests.length > 0 && details.tests.every(test => test.command === 'npm test' && test.exitCode === 0));
  assert.equal(details.nativeOracle.accepted, true);
  assert.equal(details.nativeOracle.strategies.length, 2);
  assert.ok(details.independentChecks.every(check => check.status === 'verified' && check.coverage.checkedCases === 264));
  const content = require('./model-text.cjs').candidates(input.files, records).at(-1);
  assert.equal(content, details.artifactContent, 'The applied file must come from the actual model patches');
}

async function check(input) {
  const row = evidence.json(input.files, 'result.json');
  assert.deepEqual(row, input.row);
  const records = trace.check(input);
  const initial = trace.first(records);
  assert.equal(row.firstRequestHash, initial.firstRequestHash);
  assert.equal(row.firstCandidate, initial.firstCandidate);
  const mission = nativeMission(input.files);
  assert.equal(row.missionStatus, mission.status);
  assert.equal(row.missionError, mission.error || null);
  repairFeedback(input, records, mission);
  completion(input, mission, records);
  const execution = evidence.json(input.files, 'execution.json');
  assert.equal(row.label, { executed: 'success', failed: 'failure', unavailable: 'unresolved' }[execution.status] || 'unresolved');
  const answer = normalize(shape(input.item), project(input.item, execution));
  assert.deepEqual(row.answer, answer);
  if (!input.integrityOnly) {
    const checked = await require('../paired/judge.cjs').judge({ item: input.item, answer, evidence: execution });
    assert.equal(row.judgment.correct, checked.correct);
    assert.equal(row.judgment.verdict, checked.verdict);
  }
  return { seed: row.seed, mode: row.mode,
    candidates: require('./model-text.cjs').candidates(input.files, records),
    reportedFirstCandidate: row.firstCandidate, firstRequestHash: row.firstRequestHash,
    repairAttempted: row.repairAttempts.length > 0,
    repairedSuccess: row.repairAttempts.length > 0 && row.label === 'success' && row.judgment.correct === true };
}

function sources(files, protocol) {
  const manifest = evidence.json(files, 'source-manifest.json');
  assert.equal(hash(JSON.stringify(manifest.hashes)), manifest.digest);
  assert.equal(protocol.sourceDigest, manifest.digest);
  const portable = require('../paired/portable.cjs');
  for (const name of ['run.cjs', 'trial.cjs', 'engine.cjs', 'trace.cjs', 'protocol.json']) {
    assert.ok(portable.sourceMatches(fs.readFileSync(path.join(__dirname, name)),
      manifest.hashes['benchmarks/workers/code-repair/' + name]), 'Historical campaign changed: ' + name);
  }
  for (const [name, value] of Object.entries(require('./protocol.json'))) assert.deepEqual(protocol[name], value);
  assert.deepEqual(protocol.items, require('../paired/cases.cjs').cases().filter(item => item.id === 'bounded-code'));
  producerSources(manifest);
  return manifest;
}

function producerSources(manifest) {
  const names = ['backend/src/services/workerCodeTestRepair.js', 'backend/src/services/workerCodeTestRepairBudget.js',
    'backend/src/services/workerInferenceLimits.js', 'backend/src/services/agentRecovery/queueWorkerRecovery.js',
    'backend/src/services/agentRecovery/testOnlyRecovery.js', 'backend/tests/boundedCodeWorkerQualification.cjs',
    'backend/tests/run_worker_compliance_mission.cjs', 'benchmarks/workers/paired/run.cjs'];
  for (const name of names) assert.ok(require('../paired/portable.cjs').sourceMatches(
    fs.readFileSync(path.resolve(__dirname, '../../..', name)), manifest.hashes[name]), 'Historical producer changed: ' + name);
}

async function verify(files) {
  const protocol = evidence.json(files, 'protocol.json');
  assert.equal(protocol.schema, 'genos.worker-code-single-repair/v1');
  const manifest = sources(files, protocol);
  const done = evidence.json(files, 'completion.json');
  assert.equal(done.status, 'finished');
  assert.equal(done.sourceDigest, manifest.digest);
  assert.equal(done.sourceVerified, true);
  assert.equal(done.modelVerified, true);
  for (const name of ['model-before.json', 'model-after.json']) assert.equal(evidence.json(files, name).digest, protocol.model.digest);
  const rows = files.bytes('results.jsonl').toString('utf8').trim().split('\n').map(JSON.parse);
  assert.equal(rows.length, 6);
  assert.equal(done.rows, 6);
  const seen = new Set();
  const reconstructed = [];
  const integrityOnly = process.argv.includes('--integrity-only');
  for (const row of rows) {
    assert.ok(protocol.seeds.includes(row.seed));
    const mode = protocol.modes.find(mode => mode.id === row.mode);
    assert.ok(mode);
    assert.equal(row.runId, `bounded-code-s${row.seed}-${row.mode}`);
    assert.ok(!seen.has(row.runId)); seen.add(row.runId);
    reconstructed.push(await check({ row, mode, protocol, files: files.child(row.runId), item: protocol.items[0], integrityOnly }));
  }
  assert.deepEqual(summary(rows), evidence.json(files, 'summary.json'));
  if (files.names('').includes('derived-analysis.json')) {
    assert.deepEqual(evidence.json(files, 'derived-analysis.json'), analysis(manifest.digest, reconstructed));
  }
  require('../paired/portable.cjs').sources(manifest);
  const report = { status: integrityOnly ? 'trace_integrity_verified' : 'trace_and_oracles_verified',
    rows: rows.length, oracleReplay: !integrityOnly, archiveSha256: files.seal?.archiveSha256 || null,
    sourceDigest: manifest.digest, reconstructed,
    projectionNote: 'Original rows/summary are preserved. Their firstCandidate projection used the last streaming chunk. Candidates above reconstruct all message.content chunks from raw provider traces.',
    scope: 'Published trace audit: actual provider seeds/caps/usage, total budgets, failing-test feedback, model patches, native promotion records and external code oracle. No original paths, GPU, model or Lean required; no independent remote attestation.' };
  console.log(JSON.stringify(report));
  return report;
}

function analysis(sourceDigest, reconstructed) {
  return { schema: 'genos.worker-code-repair-analysis/v1', sourceDigest, rows: reconstructed,
    scope: 'Post-capture reconstruction of streamed patch content; original results and summary are unchanged.' };
}

module.exports = { verify, check, analysis };
if (require.main === module) verify(evidence.archive(path.resolve(process.argv[2]))).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});
