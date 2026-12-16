'use strict';

const { withTransaction } = require('../../db');
const garage = require('../workerGarageService');

function fail(code) { throw Object.assign(new Error(code), { code }); }

async function assertCompleted(db, request) {
  const worker = await db.get(`SELECT a.* FROM agents a
    JOIN mission_agents ma ON ma.agent_id = a.id
    JOIN missions m ON m.mission_id = ma.mission_id
    WHERE a.id = ? AND a.parent_agent_id = ? AND ma.mission_id = ?
      AND m.orchestrator_agent_id = a.parent_agent_id AND m.status = 'active'
      AND a.execution_mode = 'worker'`, request.workerId, request.parentId, request.missionId);
  if (!worker) fail('PHASE_PARENT_OR_MISSION_MISMATCH');
  if (!['completed', 'idle'].includes(worker.status)) fail('PHASE_NOT_COMPLETED');
  if (worker.runtime_pid || worker.is_apoptotic) fail('PHASE_WORKER_NOT_QUIESCENT');
  return { ...await assertRun(db, request), workerStatus: worker.status };
}

async function assertRun(db, request) {
  const latest = await db.get(`SELECT id, status FROM strategy_execution_runs
    WHERE agent_id = ? ORDER BY rowid DESC LIMIT 1`, request.workerId);
  if (latest?.id !== request.runId || latest?.status !== 'completed') fail('PHASE_RUN_NOT_COMPLETED');
  await assertReceipt(db, request);
  const state = require('../agentOrchestrationState');
  assertQuiescent(state, request.workerId);
  await require('../garageReservationGuard').assertReservation(db, {
    orchestratorId: request.parentId, workerId: request.workerId
  });
  return latest;
}

function assertQuiescent(state, workerId) {
  if ([state.activeProcesses, state.missionStarts, state.pendingWorkerRecoveries,
    state.activeWorkerRecoveryDispatches].some(collection => collection.has(workerId))) {
    fail('PHASE_WORKER_NOT_QUIESCENT');
  }
}

async function read(db, request) {
  return withTransaction(db, async () => {
    await assertCompleted(db, request);
    const report = await require('../epistemic/nativeOracleGate').recordedReport(db, {
      runId: request.runId, agentId: request.workerId
    });
    if (!report) fail('PHASE_REPORT_REQUIRED');
    return report;
  });
}

async function assertReceipt(db, request) {
  const receipt = await require('../biologicalWorkerStore').receipt(db, request.runId);
  if (receipt?.workerId !== request.workerId || receipt?.missionId !== request.missionId) fail('PHASE_RECEIPT_REQUIRED');
  if (receipt.result?.verified !== true || receipt.budgetAssessment?.satisfied !== true) fail('PHASE_RECEIPT_REJECTED');
  if (!require('../biologicalWorkerReceiptService').semanticReceiptAccepted(receipt.semanticVerification)) {
    fail('PHASE_RECEIPT_REJECTED');
  }
}

async function release(db, request) {
  if (!request?.workerId || !request.parentId || !request.runId || !request.missionId) fail('PHASE_IDENTITY_REQUIRED');
  return withTransaction(db, async () => {
    const run = await assertCompleted(db, request);
    const alreadyIdle = run.workerStatus === 'idle';
    if (!alreadyIdle && !await garage.enterIdleState(db, request.workerId, request.parentId)) fail('PHASE_IDLE_TRANSITION_REFUSED');
    return { workerId: request.workerId, runId: run.id, status: 'idle',
      phaseCompleted: true, alreadyIdle, scientificResultVerified: false };
  });
}

module.exports = { read, release };
