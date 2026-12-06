'use strict';

const { withTransaction } = require('../db');
const reader = require('./topology/workerResultReader.cjs');
const workerStore = require('./biologicalWorkerStore');
const adapters = require('./topologyCompletionAdapters');
const { closeMission } = require('./missionClosureService');
const { closureInput } = require('./topologyCompletionAdapters/dossier');
const { digest } = require('./evidenceContractService');

function refused(reason) {
  return Object.assign(new Error(reason), { code: 'TOPOLOGY_NATIVE_CLOSURE_REQUIRED' });
}

async function verifyWorker(db, input) {
  const binding = await workerStore.latestBindingForMission(db, input);
  if (!binding) throw refused('Topology worker has no native mission binding.');
  const request = { runId: binding.runId, agentId: input.workerId };
  const saved = await reader.readEvidence(db, { missionId: input.missionId,
    executionRunId: binding.runId, member: { workerId: input.workerId } });
  if (!saved.valid || saved.receipt.result.verified !== true
      || saved.receipt.budgetAssessment?.satisfied !== true) throw refused('Topology worker proof or budget is incomplete.');
  if (input.reportHash && digest(saved.receipt.evidence.report) !== input.reportHash) {
    throw refused('The audited report does not match its native worker proof.');
  }
  request.event = saved.event.event;
  const gate = await require('./epistemic/nativeOracleGate').historical(db, request);
  if (!gate) throw refused('Topology worker native acceptance is missing.');
  await require('./epistemic/nativeOracleProof').assertCompletedEvidence(db, {
    proof: gate.proof, request, report: saved.receipt.evidence.report });
}

function reportHash(dossier, workerId) {
  const proof = dossier.roster.evidenceProofs.find(item => item.content?.workerId === workerId);
  const hash = proof?.content?.reportHash;
  if (hash) return hash;
  const report = proof?.content?.evidence?.report;
  if (!report) throw refused('Topology worker report binding is missing.');
  return digest(report);
}

async function complete(input) {
  return withTransaction(input.db, async () => {
    const { db, context, mode, sessionId, members } = input;
    if (!members?.length) throw refused('A nonempty native roster is required.');
    const output = { complete: true };
    const scope = { db, mode, missionId: context.missionId, orchestratorId: context.orchestratorId,
      teamRunId: mode === 'a_team' ? sessionId : undefined,
      trinityExperimentId: mode === 'trinity' ? sessionId : undefined,
      missionScope: context.request.missionScope, missionObjective: context.task,
      completionContract: context.request.completionContract, output };
    const evidence = await require('./missionCompletionEvidenceService').collect({ db, missionId: scope.missionId, members });
    const dossier = await adapters.resolve(mode).build({ context: scope, evidence });
    const result = closeMission(closureInput(dossier));
    if (!result.success) throw refused(`Topology closure refused: ${result.reasons.join(', ')}`);
    await finalizeNative({ db, context: scope, dossier, result });
    return { completionContract: result, lifecycle: output.lifecycle };
  });
}

async function finalizeNative(input) {
  const { db, context, dossier, result } = input;
  if (!result.success) throw refused('A successful canonical topology closure is required.');
  for (const workerId of dossier.roster.requiredMemberIds) await verifyWorker(db, {
    missionId: context.missionId, workerId, reportHash: reportHash(dossier, workerId) });
  await require('./topologyLifecycleService').settle(db, { context, dossier, result });
}

module.exports = { complete, verifyWorker, finalizeNative };
