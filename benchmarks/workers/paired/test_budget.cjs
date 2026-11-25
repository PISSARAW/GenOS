'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const budget = require('../../../backend/tests/boundedCodeWorkerQualification.cjs');

test('Code budget override is explicit, bounded and leaves other worker kinds unchanged', () => {
  const originalFlag = process.env.GENOS_COMPLIANCE_BOUNDED_CODE;
  const originalTokens = process.env.GENOS_COMPLIANCE_TOKENS;
  try {
    process.env.GENOS_COMPLIANCE_BOUNDED_CODE = '1';
    delete process.env.GENOS_COMPLIANCE_TOKENS;
    assert.equal(budget.tokens('bounded_worker'), 5000);
    process.env.GENOS_COMPLIANCE_TOKENS = '8000';
    assert.equal(budget.tokens('bounded_worker'), 8000);
    assert.equal(budget.tokens('scout_cell'), 5000);
    const policy = budget.executionPolicy('bounded_worker');
    const allowedTest = require('../../../backend/src/services/localCodeWorkerService').allowedTest;
    assert.equal(allowedTest('npm test', policy.allowedCommands), true);
    assert.equal(allowedTest('node tests/bounded-code.cjs', policy.allowedCommands), false);
    assert.equal(allowedTest('git push', policy.allowedCommands), false);
    assert.deepEqual(policy.allowedWritePaths, ['src/answer.gexpr']);
    process.env.GENOS_COMPLIANCE_TOKENS = '3000';
    assert.throws(() => budget.tokens('bounded_worker'));
  } finally {
    if (originalFlag === undefined) delete process.env.GENOS_COMPLIANCE_BOUNDED_CODE;
    else process.env.GENOS_COMPLIANCE_BOUNDED_CODE = originalFlag;
    if (originalTokens === undefined) delete process.env.GENOS_COMPLIANCE_TOKENS;
    else process.env.GENOS_COMPLIANCE_TOKENS = originalTokens;
  }
});
