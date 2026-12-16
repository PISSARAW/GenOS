'use strict';

const fs = require('node:fs');
const assert = require('node:assert/strict');
const evidence = require('../../src/services/morphogenesis/morphogenesisPairedOutcomeEvidence');
const receipts = require('../../src/services/epistemicVerifierReceiptService');
const calibration = require('../../src/services/morphogenesis/morphogenesisSelectorCalibration');
const trust = require('../../src/services/verifierTrustRegistry');
const request = JSON.parse(fs.readFileSync(0, 'utf8'));

function sign(resultId, evidenceDigest, checkedAt) {
  return receipts.issueReceipt({ resultId, evidenceDigest, checkedAt, independent: true,
    verifierDigest: trust.getVerifier('benchmark').digest,
    independenceDescriptor: { workspaceId: request.workspaceId, actorId: 'independent-test-oracle' } });
}

function predict() {
  fs.writeFileSync('owner', request.workspaceId, { flag: 'wx' });
  const prediction = { ...request.spec, predictedGain: 0.9, predictedCost: 0.05,
    method: 'test_prior', recordedAt: new Date().toISOString() };
  const receipt = sign(prediction.id, evidence.sha(evidence.observedPrediction(prediction)), prediction.recordedAt);
  if (request.taskId === 'wrong-prediction') receipt.signature = 'invalid';
  return { ...prediction, receipt };
}

function assess(arm) {
  const expected = request.taskId === 'negative' ? request.seed : request.seed + 2;
  const quality = Number(arm.output === expected);
  const digest = evidence.sha(evidence.observedAttempt({ ...arm.attempt, quality }));
  return { quality, oracleReceipt: sign(arm.attempt.id, digest) };
}

function respond() {
  if (request.phase === 'predict') return predict();
  assert.equal(fs.readFileSync('owner', 'utf8'), request.workspaceId);
  if (request.phase === 'assess') return { control: assess(request.control), candidate: assess(request.candidate) };
  assert.equal(request.phase, 'certify');
  assert.equal(evidence.validPairedEvidence(request.row), true);
  assert.equal(request.evidenceDigest, calibration.digest(request.row));
  const receipt = sign(request.row.id, request.evidenceDigest);
  if (request.taskId === 'wrong-certificate') receipt.signature = 'invalid';
  return receipt;
}

console.log(JSON.stringify({ schema: 'genos.morphogenesis.p3-adapter-receipt/v1',
  attemptId: request.attemptId, idempotencyKey: request.attemptId, inputHash: request.inputHash,
  executionKind: 'native-runtime', framework: 'shadow-test', adapterVersion: '1',
  metrics: { tokens: 0, latencyMs: 1, cost: 0 }, candidate: respond() }));
