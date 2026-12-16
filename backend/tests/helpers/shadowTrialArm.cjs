'use strict';

// Deterministic test workload. No model or production mission runs in this process.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const transitions = require('../../src/services/morphogenesis/morphogenesisTransitionReceipt');
const request = JSON.parse(fs.readFileSync(0, 'utf8'));
assert.equal(process.env.GENOS_EPISTEMIC_RECEIPT_SECRET, undefined);
assert.equal(request.productionAuthorized, false);
assert.equal(process.permission.has('fs.write', __filename), false);
assert.equal(process.permission.has('child'), false);
fs.writeFileSync('owner', request.workspaceId, { flag: 'wx' });

function runCandidate() {
  const { topology, variant, candidateId } = request.organization;
  const members = request.workerKinds.map((workerKind, index) => ({
    workerKind, workerId: request.trialId + '-' + index, morphologyTopology: topology,
    morphologyVariant: variant, tokenBudget: 100 }));
  const state = { normalizedMission: { missionId: request.workspaceId, prompt: request.mission },
    workers: new Map(members.map(member => [member.workerId, member])) };
  const admission = { status: 'admitted', selectionBasis: 'isolated_shadow_trial',
    recipe: { id: candidateId, topology, variant }, actualPlan: { workerAssignments: members } };
  const plan = { morphologyPatch: { graph: { graphId: request.workspaceId, version: 1 } } };
  const transitionReceipt = transitions.sealTransitionReceipt({ state, adaptation: { receipt: {}, admission, plan },
    survivors: members.map(member => ({ agentId: member.workerId })), continuation: { perWorkerTokens: 100 } });
  transitions.finalizeTransitionQueue(transitionReceipt, members.map(member => member.workerId));
  const workerResults = members.map(member => ({ agentId: member.workerId, workerKind: member.workerKind,
    topology, variant, allocatedTokens: 100, status: 'completed', transitionId: transitionReceipt.transitionId }));
  const values = members.map((_, index) => request.seed + index);
  if (request.taskId === 'corrupt') transitionReceipt.identity.candidateId = 'different';
  return { completed: true, output: Math.max(...values), transitionReceipt, workerResults };
}

const candidate = request.phase === 'candidate' ? runCandidate() : { completed: true, output: request.seed };
// Synthetic usage for the held-out calibration test, never a provider usage measurement.
const tokens = request.taskId === 'overrun' ? request.budgetTokens + 1 : request.phase === 'candidate' ? 270 : 0;
console.log(JSON.stringify({ schema: 'genos.morphogenesis.p3-adapter-receipt/v1',
  attemptId: request.attemptId, idempotencyKey: request.attemptId, inputHash: request.inputHash,
  executionKind: 'native-runtime', framework: 'shadow-test', adapterVersion: '1',
  metrics: { tokens, latencyMs: 1, cost: 0 }, candidate }));
