'use strict';

const assert = require('node:assert/strict');
const { runKind } = require('./run_worker_gate_campaign.cjs');

async function main() {
  const previous = process.env.GENOS_COMPLIANCE_ADAPTIVE_TARGET;
  process.env.GENOS_COMPLIANCE_ADAPTIVE_TARGET = '5';
  try {
    const attempt = await runKind('adaptive_worker', new Set());
    assert.equal(attempt.exitCode, 1);
    assert.equal(attempt.result.runtimeStarted, true);
    assert.equal(attempt.result.executionRunBound, true);
    assert.equal(attempt.result.nativeExecution, true);
    assert.equal(attempt.result.terminalEvent, 'AGENT_FAILED');
    assert.equal(attempt.result.errorCode, 'WORKER_ADAPTATION_TARGET_UNMET');
    assert.notEqual(attempt.result.status, 'completed');
    assert.equal(attempt.verified, false);
    assert.equal(attempt.result.oracleAccepted, false);
    console.log('Persisted adaptive mission: an unattainable target fails without completion or promotion.');
  } finally {
    if (previous === undefined) delete process.env.GENOS_COMPLIANCE_ADAPTIVE_TARGET;
    else process.env.GENOS_COMPLIANCE_ADAPTIVE_TARGET = previous;
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
