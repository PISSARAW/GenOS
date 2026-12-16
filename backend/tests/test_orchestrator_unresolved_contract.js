'use strict';
const assert = require('node:assert/strict');
const { workerArtifactResponseFormat } = require('../src/services/agents/workerArtifactResponseSchema');
const { classifyFinalReport } = require('../src/services/workerFailureRecoveryService');

const outcomes = workerArtifactResponseFormat('creative_worker', ['mission']).schema.properties.outcome.enum;
assert.deepEqual(outcomes, ['success', 'unresolved']);
const reports = {
  success: { outcome: 'success', claims: [{ statement: 'Observed', evidence: ['mission'] }] },
  unresolved: { outcome: 'unresolved', claims: [], uncertainties: ['No upstream source was delivered.'] }
};
for (const outcome of outcomes) {
  const classified = classifyFinalReport(reports[outcome]);
  if (outcome === 'success') assert.equal(classified.outcome, 'success');
  else {
    assert.equal(classified.outcome, 'failed');
    assert.equal(classified.failure.category, 'unresolved_task');
    assert.match(classified.failure.reason, /No upstream source was delivered/);
    assert.doesNotMatch(classified.failure.reason, /Unsupported/);
    assert.equal(classified.noAnswerProof, undefined, 'missing evidence is not a proof of impossibility');
  }
}
const partial = classifyFinalReport({ ...reports.unresolved, claims: reports.success.claims });
assert.equal(partial.outcome, 'failed', 'a partial sourced claim cannot promote an unresolved task');
const unbounded = classifyFinalReport({ ...reports.unresolved, uncertainties: ['x'.repeat(10000)] });
assert.ok(unbounded.failure.reason.length <= 4000);
assert.match(classifyFinalReport({ outcome: 'unknown' }).failure.reason, /Unsupported/);
console.log('Schema-declared unresolved reports remain bounded non-success outcomes with their actual reason.');
