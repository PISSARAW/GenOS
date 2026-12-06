'use strict';

const { digest } = require('./biologicalIntegrity');
const { validateReceipt } = require('./epistemicVerifierReceiptService');
const { listVerifierDigests } = require('./verifierTrustRegistry');

function invalid() {
  throw Object.assign(new Error('Relation learning requires a verified, pair-bound independent receipt.'),
    { code: 'RELATION_OUTCOME_UNVERIFIED' });
}

function payloadOf(result) {
  const receipt = result.receipt;
  if (!receipt || !Array.isArray(receipt.executionEvidence) || receipt.executionEvidence.length !== 1) invalid();
  if (!validateReceipt(receipt, listVerifierDigests()) || receipt.independent !== true) invalid();
  if (Date.parse(receipt.checkedAt) > Date.now() || result.oracleRef !== receipt.nonce) invalid();
  const payload = receipt.executionEvidence[0];
  if (!payload || receipt.evidenceDigest !== digest(payload)) invalid();
  return payload;
}

function bindingMatches(payload, context) {
  const { relation, scope, domain } = context;
  return payload.kind === 'social_relation_outcome' && payload.relationId === relation.id
    && payload.sourceAgentId === relation.sourceAgentId && payload.targetAgentId === relation.targetAgentId
    && payload.organizationId === scope.organizationId && payload.projectId === scope.projectId
    && payload.domain === domain;
}

function originMatches(payload, relation) {
  return typeof payload.eventId === 'string' && payload.eventId.trim().length > 0
    && payload.eventId.length <= 512 && typeof payload.sourceRoot === 'string'
    && /^[a-f0-9]{64}$/i.test(payload.sourceRoot) && typeof payload.evaluatorId === 'string'
    && payload.evaluatorId.trim().length > 0
    && ![relation.sourceAgentId, relation.targetAgentId].includes(payload.evaluatorId);
}

function outcomeOf(row, context) {
  let result;
  try { result = JSON.parse(row.result_json); } catch (_) { invalid(); }
  if (result?.verified !== true || ![0, 1].includes(row.score)) invalid();
  const payload = payloadOf(result);
  if (!bindingMatches(payload, context) || !originMatches(payload, context.relation)) invalid();
  validateResultBinding(payload, row, result.receipt);
  return { id: row.id, success: row.score === 1, oracleRef: result.oracleRef,
    eventId: payload.eventId, sourceRoot: payload.sourceRoot.toLowerCase(), evaluatorId: payload.evaluatorId };
}

function validateResultBinding(payload, row, receipt) {
  if (payload.evaluationRunId !== row.id || payload.score !== row.score || receipt.resultId !== row.id) invalid();
  const status = row.score === 1 ? 'verified' : 'refuted';
  if (receipt.status !== status) invalid();
}

module.exports = { outcomeOf };
