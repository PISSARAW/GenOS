'use strict';

const { resolve } = require('../workerInferenceLimits');
const { emit } = require('../agentOrchestrationState');

function decision(mission) {
  if (!resolve(mission)?.testRepairOnly) return null;
  return { action: 'escalate_unresolved', terminal: true, retry: false,
    reason: 'The explicit test-only inference policy permits no additional recovery worker after the bounded local attempts.' };
}

function close(mission, event) {
  const policy = decision(mission);
  if (!policy) return null;
  const report = require('../workerFailureRecoveryService').failureReport(event, mission);
  emit(mission.orchestratorAgentId || mission.agentId, 'WORKER_RECOVERY_EXHAUSTED', 'INFERENCE_LIMIT',
    policy.reason, { workerId: report.workerId, report, decision: policy }, 'warning');
  return { report, decision: policy, queued: false, inferenceBounded: true };
}

module.exports = { close, decision };
