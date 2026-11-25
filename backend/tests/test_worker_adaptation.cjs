'use strict';

const assert = require('node:assert/strict');
const { method } = require('./helpers/adaptiveWorkerFixture.cjs');
const { runAdaptive } = require('../src/services/agents/workerScopedProcedures');
const { checkObservation } = require('../src/services/epistemic/oracleObservationChecks');
const { digest, clone } = require('../src/services/trinityProvenanceValues');

const context = { mission: { workerContract: { mission: { scope: 'fixture://scheduling' },
  limits: { maxIterations: 3, maxStrategyChanges: 1 } } }, deadline: Date.now() + 30000 };

function subject(input) {
  return { domain: 'adaptive_strategy', method: input,
    result: runAdaptive(input, context).evidenceReport.workerArtifact.content };
}

function expectStatus(input, status) {
  for (const strategy of ['adaptive_trial_map', 'adaptive_trial_replay']) {
    assert.equal(checkObservation(input, strategy).status, status, strategy);
  }
}

function replaceSearchResult(input, output) {
  const parameters = input.method.parameters.trials[1].procedure.parameters;
  const methodId = 'bounded_search';
  const inputDigest = `sha256:${digest({ methodId, parameters })}`;
  const forged = { schema: 'genos.adaptive-trial/v1', methodId, inputDigest, result: output,
    id: `solver://sha256:${digest({ methodId, inputDigest, output })}` };
  input.result.trialReceipts[1] = forged;
  input.result.result = output;
  input.result.strategyTrace[1].evidence = [forged.id];
  input.result.strategyTrace[1].reason = `Previous makespan 7; changed strategy to bounded_search; observed makespan ${output.makespan}.`;
}

const adapted = subject(method());
assert.deepEqual(adapted.result.trialReceipts.map(receipt => receipt.result.makespan), [7, 6]);
assert.equal(adapted.result.strategyTrace[1].decision, 'changed');
assert.equal(adapted.result.result.makespan, 6);
expectStatus(adapted, 'verified');
expectStatus(clone(adapted), 'verified');

const alreadyEnough = method();
alreadyEnough.parameters.targetMakespan = 7;
const stopped = subject(alreadyEnough);
assert.equal(stopped.result.trialReceipts.length, 1, 'Stop when the assigned target is reached.');
expectStatus(stopped, 'verified');

const impossible = method();
impossible.parameters.targetMakespan = 5;
assert.throws(() => subject(impossible), { code: 'WORKER_ADAPTATION_TARGET_UNMET' });
const exhausted = structuredClone(context);
exhausted.mission.workerContract.limits.maxStrategyChanges = 0;
assert.throws(() => runAdaptive(method(), exhausted), { code: 'WORKER_STRATEGY_LIMIT' });
assert.throws(() => runAdaptive(method(), { ...context, deadline: Date.now() - 1 }),
  { code: 'WORKER_DEADLINE_EXCEEDED' });

for (const mutate of [
  value => { value.result.strategyTrace[1].decision = 'retained'; },
  value => { value.result.trialReceipts[1].id = `solver://sha256:${'0'.repeat(64)}`; },
  value => { value.result.trialReceipts[1].inputDigest = `sha256:${'0'.repeat(64)}`; },
  value => { value.result.result.makespan = 5; },
  value => { value.result.trialReceipts[1].result.assignments[0].jobs.push('foreign'); },
  value => { value.method.parameters.targetMakespan = 5; },
  value => { value.method.parameters.targetMakespan = 7; },
  value => { value.result.trialReceipts.pop(); },
  value => { value.method.version = 2; },
  value => { value.method.methodId = 'unregistered'; }
]) {
  const changed = structuredClone(adapted);
  mutate(changed);
  expectStatus(changed, 'refuted');
}

const feasibleButSuboptimal = structuredClone(adapted);
delete feasibleButSuboptimal.method.parameters.targetMakespan;
replaceSearchResult(feasibleButSuboptimal, structuredClone(adapted.result.trialReceipts[0].result));
expectStatus(feasibleButSuboptimal, 'refuted');
const invalidSchedule = structuredClone(adapted);
const invalidOutput = structuredClone(adapted.result.result);
invalidOutput.assignments[0].jobs.push('foreign');
replaceSearchResult(invalidSchedule, invalidOutput);
expectStatus(invalidSchedule, 'refuted');

const oversized = method();
oversized.parameters.trials[0].procedure.parameters.jobs = Array.from({ length: 9 },
  (_, index) => ({ id: `j-${index}`, duration: 1 }));
assert.throws(() => subject(oversized), { code: 'WORKER_ADAPTATION_INVALID' });

for (let sample = 0; sample < 40; sample += 1) {
  const input = method();
  delete input.parameters.targetMakespan;
  const parameters = input.parameters.trials[0].procedure.parameters;
  parameters.machines = sample % 4 + 1;
  parameters.jobs = Array.from({ length: sample % 8 + 1 }, (_, index) => ({
    id: `j-${index}`, duration: (sample * 7 + index * 3) % 11 + 1
  }));
  const checked = subject(input);
  assert.ok(checked.result.result.makespan <= checked.result.trialReceipts[0].result.makespan);
  expectStatus(checked, 'verified');
}

const repeated = method();
delete repeated.parameters.targetMakespan;
repeated.parameters.trials = Array(20).fill(repeated.parameters.trials[0]);
const generous = structuredClone(context);
generous.mission.workerContract.limits.maxIterations = 20;
expectStatus({ domain: 'adaptive_strategy', method: repeated,
  result: runAdaptive(repeated, generous).evidenceReport.workerArtifact.content }, 'verified');

const largeProbe = method();
delete largeProbe.parameters.targetMakespan;
largeProbe.parameters.trials.length = 1;
largeProbe.parameters.trials[0].procedure.parameters.jobs = Array.from({ length: 10000 },
  (_, index) => ({ id: `large-${index}`, duration: 1 }));
expectStatus(subject(largeProbe), 'verified');
console.log('Adaptive worker changes algorithm on unmet target (7 -> 6), stops on success, and rejects impossible targets, forged receipts and exhausted limits.');
