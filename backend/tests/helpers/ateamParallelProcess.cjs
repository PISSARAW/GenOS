'use strict';

// Deterministic work only. This process has no access to the test authority's environment.
const assert = require('node:assert/strict');
const operations = {
  author: () => [2, 3, 5, 7].reduce((sum, item) => sum + item, 0),
  independent: () => [11, 13].reduce((sum, item) => sum + item, 0),
  intermediate: inputs => inputs.author * 2,
  final: inputs => inputs.independent + inputs.intermediate
};

const timer = setTimeout(() => process.exit(2), 90000);
process.once('message', ({ memberId, inputs, workerId, mission }) => {
  const value = operations[memberId](inputs);
  assert.ok(Number.isSafeInteger(value));
  const usage = process.cpuUsage();
  clearTimeout(timer);
  process.send({ value, workerId, pid: process.pid, cpuMicros: usage.user + usage.system,
    replacement: mission.includes('ADAPTIVE REPLACEMENT CONTEXT'),
    body: 'Complete checked domain dossier. The computed integer for ' + memberId + ' is ' + value + '.' },
  () => process.disconnect());
});
