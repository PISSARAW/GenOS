'use strict';

const { isDeepStrictEqual } = require('node:util');
const STATEMENT = 'The parent-directed proposal satisfies its sealed organizational contract; task correctness and application are not certified.';
const DOMAIN = 'parent_worker_request';

function parse(content) {
  const report = content.report;
  if (content.workerKind !== 'sub_orchestrator' || report.outcome !== 'success') return null;
  if (!Array.isArray(report.claims) || report.claims.length !== 1) return null;
  if (!Array.isArray(report.childSummaries) || report.childSummaries.length !== 0) return null;
  if (!isDeepStrictEqual(report.workerArtifact?.content?.claims, report.claims)) return null;
  const proposal = JSON.parse(report.claims[0].statement);
  if (Object.keys(proposal).length !== 1) return null;
  return proposal.laplace;
}

function valid(contract) {
  return contract?.domain === DOMAIN && contract.version === 1
    && Number.isSafeInteger(contract.revision) && contract.revision >= 0
    && /^[a-f0-9]{64}$/.test(contract.catalogHash || '') && validLimits(contract);
}

function validLimits(contract) {
  return Number.isSafeInteger(contract.maxParallel) && contract.maxParallel >= 1 && contract.maxParallel <= 16
    && Number.isSafeInteger(contract.defaultTokens) && contract.defaultTokens > 0;
}

function finalProposal(action) {
  if (Object.keys(action).some(key => !['operation', 'candidate', 'reason'].includes(key))) return false;
  if (action.candidate === null) return typeof action.reason === 'string' && !!action.reason.trim();
  return action.candidate?.verification_status === 'unverified'
    && typeof action.candidate.fen === 'string' && Boolean(action.candidate.strategy);
}

function topologyProposal(action, contract) {
  const fields = ['operation', 'requestId', 'expectedRevision', 'mission', 'topology', 'variantId', 'workerAssignments', 'configuration'];
  if (Object.keys(action).some(key => !fields.includes(key))) return false;
  if (action.expectedRevision !== contract.revision || !/^[A-Za-z0-9_-]{1,100}$/.test(action.requestId || '')) return false;
  if (typeof action.mission !== 'string' || !action.mission.trim()) return false;
  const registry = require('../morphogenesis/registry/topologyRegistry').createTopologyRegistry();
  if (!registry.variants.resolve(action.topology, action.variantId)) return false;
  return topologyAssignments(action);
}

function topologyAssignments(action) {
  const assignments = action.workerAssignments;
  if (!assignments || Array.isArray(assignments) || typeof assignments !== 'object') return false;
  const allowed = require('../workerAssignmentContract');
  for (const assignment of Object.values(assignments)) {
    if (!allowed.DELEGABLE_KINDS.includes(assignment?.workerKind)) return false;
    allowed.preparePromptAssignment(assignment);
  }
  return true;
}

function actionValid(action, contract) {
  if (!action || typeof action !== 'object') return false;
  if (action.operation === 'final') return finalProposal(action);
  if (action.operation === 'topology') return topologyProposal(action, contract);
  if (action.operation !== 'workers') return false;
  require('../agents/parentWorkerBatch').plan(action, {
    catalogHash: contract.catalogHash, revision: contract.revision,
    maxParallel: contract.maxParallel, defaultTokens: contract.defaultTokens
  });
  return true;
}

function verify(content) {
  try {
    const contract = content.methodContract?.evaluator;
    if (!valid(contract)) return false;
    return actionValid(parse(content), contract);
  } catch (_) { return false; }
}

function statement(subject, fallback) { return subject.domain === DOMAIN ? STATEMENT : fallback; }

module.exports = { DOMAIN, STATEMENT, valid, verify, statement };
