'use strict';

function record(ctx, event, error) {
  ctx.state.missionDomainState.hasDomainFailure = true;
  ctx.state.missionDomainState.domainVerdict = 'failed';
  ctx.state.eventProcessingFailure = { eventId: event.id, message: error.message };
  const pending = ctx.state.pendingTerminalStatuses?.get(event.id);
  if (pending) {
    pending.nextStatus = 'error';
    pending.currentTask = `Runtime evidence rejected: ${error.message}`;
  }
  require('./agentOrchestrationState').emit(ctx.agentId, 'RUNTIME_EVENT_PROCESSING_FAILED', 'EVIDENCE_GATE', error.message, {
    sourceEventId: event.id, sourceEventType: event.eventType
  }, 'error');
  ctx.haltRuntime(ctx, 'event_processing', error.message, 'Runtime halted because its event could not be persisted or validated.');
  if (event.eventType === 'AGENT_COMPLETED' && ctx.emitTracked) {
    const failed = ctx.emitTracked('AGENT_FAILED', 'EVIDENCE_GATE', error.message, {
      executionRunId: ctx.executionRun.id, rejectedEventId: event.id,
      failure: { category: 'evidence_validation', reason: error.message, code: error.code }
    }, 'error', 'error');
    require('./agentTerminalStatusService').queue(ctx, { ...failed, trackedEventId: failed.id,
      currentTask: `Runtime evidence rejected: ${error.message}` }, 'error');
  }
}

module.exports = { record };
