'use strict';

function evidencePayload(eventType, payload) {
  if (eventType !== 'EVIDENCE_REPORT' || payload?.evidenceReport || !payload?.outcome) return payload;
  return { evidenceReport: payload };
}

function canonicalize(ctx, event) {
  const report = event.payload?.evidenceReport;
  const workerContract = ctx.normalizedMission?.workerContract;
  if (!report || !workerContract) return;
  const proofProvenance = require('./agentCodeExecutionEvidence').attestCodeTestResults(report, ctx.state);
  require('./agents/workerArtifactContract').validateWorkerArtifact({ events: [{
    executionRunId: ctx.executionRun.id, evidenceReport: report
  }] }, { agentId: ctx.agentId, workerContract, proofProvenance });
}

async function prepare(ctx, event) {
  if (event.eventType !== 'AGENT_COMPLETED' || !ctx.normalizedMission?.missionId) return false;
  if (ctx.dispatchedAgent?.execution_mode !== 'worker') return false;
  if (event.payload?.nativeOracleRef || event.payload?.evidenceReport?.delegatedOracleRefs?.length) return false;
  const request = { agentId: ctx.agentId, runId: ctx.executionRun.id };
  if (event.payload?.executionRunId !== request.runId) throw Error('RUNTIME_COMPLETION_RUN_MISMATCH');
  canonicalize(ctx, event);
  const reference = await require('./epistemic/nativeOracleCoordinator').prepare(ctx.db, request);
  if (!reference) throw Error('RUNTIME_COMPLETION_NATIVE_ORACLE_UNAVAILABLE');
  event.payload.nativeOracleRef = reference;
  return true;
}

async function recordExecutionEvent(ctx, event) {
  const prepared = await prepare(ctx, event);
  const decision = await require('./strategyExecutionService').recordExecutionEvent(ctx.db, ctx.agentId, event);
  if (prepared) require('./agentEvidenceService').recordWorkerEvidence(ctx.normalizedMission, event);
  return decision;
}

module.exports = { prepare, recordExecutionEvent, evidencePayload, canonicalize };
