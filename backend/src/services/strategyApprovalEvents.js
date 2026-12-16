'use strict';

const ALLOWED = new Set([
  'AGENT_AWAITING_APPROVAL', 'AGENT_RUNTIME_EXIT_OBSERVED', 'AGENT_RUNTIME_HALT_REQUESTED',
  'AGENT_HALTED', 'AGENT_FAILED', 'AGENT_RUNTIME_ERROR', 'BUDGET_EXHAUSTED',
  'EXPERIMENTAL_BUDGET_RECONCILED'
]);

function accepts(event) {
  return Boolean(event.payload?.executionRunId) && ALLOWED.has(event.eventType);
}

module.exports = { accepts };
