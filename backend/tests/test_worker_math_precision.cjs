'use strict';

const assert = require('node:assert/strict');
const { runMath } = require('../src/services/agents/deterministicWorkerMath');
const oracle = require('../src/services/epistemic/oraclePrimeIntegralChecks');

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];

function subjectFor(terms) {
  const method = { version: 1, methodId: 'compute_integral', parameters: { terms } };
  const report = runMath(method);
  return { method, result: report.evidenceReport.workerArtifact.content };
}

function expectStatus(subject, status) {
  for (const strategy of oracle.STRATEGIES) {
    assert.equal(oracle.check(subject, strategy).status, status, strategy);
  }
}

for (let count = 1; count <= PRIMES.length; count += 1) {
  const subject = subjectFor(PRIMES.slice(0, count));
  expectStatus(subject, 'verified');
  const item = subject.result.results[`I_${count}`];
  assert.equal(item.precision, count <= 3 ? 'exact' : 'numeric');
  if (count > 3) assert.equal(item.exact, null, 'Quadrature must never claim an exact expression.');
  assert.match(subject.result.solverReceipt.id, /^solver:\/\/sha256:[a-f0-9]{64}$/);
}

const approximate = subjectFor(PRIMES.slice(0, 4));
for (const change of [
  item => { item.exact = 'pi*0.4994729227'; },
  item => { item.precision = 'exact'; },
  item => { item.numeric = 42; }
]) {
  const forged = structuredClone(approximate);
  change(forged.result.results.I_4);
  expectStatus(forged, 'refuted');
}

const rounded = subjectFor(PRIMES.slice(0, 3));
rounded.result.results.I_3.numeric = Math.PI / 2;
expectStatus(rounded, 'refuted');
const inconsistentSummary = subjectFor(PRIMES.slice(0, 3));
inconsistentSummary.result.I_3_numeric = 42;
expectStatus(inconsistentSummary, 'refuted');

for (const terms of [[], [3], [2, 5], [2, 3, 4], [...PRIMES, 31]]) {
  assert.throws(() => subjectFor(terms), { code: 'WORKER_PROCEDURE_INPUT_INVALID' });
}

console.log('Math worker: all ten input sizes independently checked; false exactness and altered values rejected.');
