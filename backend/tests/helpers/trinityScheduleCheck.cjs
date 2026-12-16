'use strict';

// Independent replay of the finite scheduling fixture in the cloned workspace.
// Run only as the workspace test in the isolated verification container.
const assert = require('node:assert/strict');
const { experimental, planned, adaptive } = require('./methods.json');

function replay(input) {
  assert.equal(input.machines, 2);
  const durations = input.jobs.map(job => job.duration).sort((a, b) => b - a);
  assert.deepEqual(durations, [3, 3, 2, 2, 2]);
  const loads = [0, 0];
  for (const duration of durations) loads[loads[0] <= loads[1] ? 0 : 1] += duration;
  return Math.max(...loads);
}

assert.equal(experimental.methodId, 'measure_lpt');
assert.equal(experimental.parameters.threshold, 7);
assert.ok(replay(experimental.parameters) <= experimental.parameters.threshold);
assert.equal(planned.parameters.niche, 'planned_world');
assert.equal(planned.parameters.procedure.methodId, 'lpt');
assert.equal(replay(planned.parameters.procedure.parameters), 7);
const trials = adaptive.parameters.trials;
assert.deepEqual(trials.map(trial => trial.strategy), ['controlled_probe', 'bounded_search']);
assert.ok(trials.every(trial => trial.procedure.methodId === 'lpt'));
assert.ok(trials.every(trial => replay(trial.procedure.parameters) === 7));
const jobs = trials[1].procedure.parameters.jobs.map(job => job.duration);
const total = jobs.reduce((sum, duration) => sum + duration, 0);
const costs = Array.from({ length: 2 ** jobs.length }, (_, subset) => {
  const left = jobs.reduce((sum, duration, index) => sum + ((subset >> index) & 1) * duration, 0);
  return Math.max(left, total - left);
});
assert.equal(Math.min(...costs), 6);
assert.equal(adaptive.parameters.targetMakespan, 6);
