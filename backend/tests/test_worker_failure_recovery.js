const assert = require('assert');
const fs = require('fs');
const recovery = require('../src/services/workerFailureRecoveryService');

function report(category, attempt = 0, payload = {}) {
  return recovery.failureReport({
    eventType: 'WORKER_TASK_FAILED', detail: 'No verified result',
    payload: { failure: { category, reason: 'approach failed', evidence: ['test failed'] }, ...payload }
  }, {
    agentId: 'worker-1', orchestratorAgentId: 'orchestrator-1', prompt: 'Prove the property',
    recoveryAttempt: attempt, recoveryMaxAttempts: 3
  });
}

assert.equal(recovery.decideRecovery(report('unresolved_task', 0)).action, 'mutate_worker');
assert.equal(recovery.decideRecovery(report('unresolved_task', 1)).action, 'fork_worker');
assert.equal(recovery.decideRecovery(report('unresolved_task', 2)).action, 'replace_worker');
assert.equal(recovery.decideRecovery(report('capability_mismatch', 0)).action, 'replace_worker');
assert.equal(recovery.decideRecovery(report('falsified_hypothesis', 0)).action, 'fork_worker');
assert.deepEqual(
  [0, 1, 2].map((attempt) => {
    const decision = recovery.decideRecovery(report('mutated_output', attempt));
    return [decision.action, decision.identity];
  }),
  [['mutate_worker', 'same'], ['fork_worker', 'new'], ['replace_worker', 'new']],
  'repeated malformed outputs must evolve through distinct repair, fork, and replacement strategies'
);

const failedCodeProposal = recovery.failureReport({
  eventType: 'AGENT_FAILED',
  detail: 'Local code worker tests failed; capsule changes were rolled back.',
  payload: { proposalTests: [{ command: 'node verify.cjs', exitCode: 1,
    stderr: "AssertionError: '27.00' !== 27" }] }
}, { agentId: 'worker-code', orchestratorAgentId: 'orchestrator-1',
  prompt: 'Implement sumPrices', recoveryAttempt: 0, recoveryMaxAttempts: 3 });
assert.equal(failedCodeProposal.category, 'test_failure', 'failed proposal checks must select test recovery');
assert.match(failedCodeProposal.reason, /'27\.00' !== 27/, 'recovery must receive the failed assertion');
assert.equal(recovery.decideRecovery(failedCodeProposal).action, 'bisect_and_rollback');

const exhausted = recovery.decideRecovery(report('unresolved_task', 3));
assert.equal(exhausted.action, 'escalate_unresolved');
assert.equal(exhausted.terminal, true);
assert.match(exhausted.reason, /without an answer or a proof/i, 'budget exhaustion must remain explicitly unresolved');

const proven = recovery.decideRecovery(report('unresolved_task', 1, {
  noAnswerProof: { method: 'exhaustive enumeration', evidence: ['checked all 16 states'] }
}));
assert.equal(proven.action, 'conclude_no_answer');
assert.equal(proven.retry, false);

const invalidProof = recovery.decideRecovery(report('unresolved_task', 1, {
  noAnswerProof: { method: 'I tried', evidence: [] }
}));
assert.equal(invalidProof.action, 'fork_worker');

assert.equal(recovery.classifyFinalReport({ outcome: 'success', claims: [{ statement: '42', evidence: ['calculation'] }] }).outcome, 'success');
assert.equal(recovery.classifyFinalReport({ outcome: 'failed', claims: [] }).outcome, 'failed');
const unresolved = recovery.classifyFinalReport({ outcome: 'unresolved', claims: [
  { statement: 'partial result', evidence: ['receipt'] }
], uncertainties: ['External verification is missing'] });
assert.equal(unresolved.outcome, 'failed', 'unresolved is accepted as an evidence gap, never as success');
assert.equal(unresolved.failure.category, 'unresolved_task');
assert.match(unresolved.failure.reason, /External verification is missing/);
assert.doesNotMatch(unresolved.failure.reason, /Unsupported/);
assert.equal(recovery.classifyFinalReport({ outcome: 'unresolved', claims: [] }).outcome, 'failed');
assert.match(recovery.classifyFinalReport({ outcome: 'invented', claims: [] }).failure.reason, /Unsupported/);
assert.equal(recovery.classifyFinalReport({ claims: [], uncertainties: ['not solved'] }).outcome, 'failed');
assert.equal(recovery.classifyFinalReport({ outcome: 'no_answer', noAnswerProof: { evidence: [] } }).outcome, 'failed');
assert.equal(recovery.classifyFinalReport({ outcome: 'no_answer', noAnswerProof: { method: 'enumeration', evidence: ['all states checked'] } }).outcome, 'no_answer');

const runtimeSource = fs.readFileSync(require.resolve('../bin/agent-runtime-close.cjs'), 'utf8');
assert(runtimeSource.includes("eventType: isWorker ? 'WORKER_TASK_FAILED' : 'AGENT_FAILED'") || runtimeSource.includes("WORKER_TASK_FAILED"), 'semantic worker failures must be emitted to the control plane');
assert(runtimeSource.includes("WORKER_NO_ANSWER_PROVEN"), 'evidence-backed no-answer conclusions must be explicit');
const missionExecutionSource = fs.readFileSync(require.resolve('../src/services/agentRuntimeAdapter/missionExecution.js'), 'utf8');
assert(missionExecutionSource.includes("'WORKER_RECOVERY_DECISION'"), 'the orchestrator must record its recovery decision');
assert(missionExecutionSource.includes("dispatchWorkerRecovery(agentId)"), 'a queued recovery must be dispatched after the failed runtime releases its slot');

console.log('Worker failure recovery checks passed.');
