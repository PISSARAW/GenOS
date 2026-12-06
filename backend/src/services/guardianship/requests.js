'use strict';

const { withTransaction } = require('../../db');
const policyService = require('./policy');
const { scopeValues, fail } = policyService;
const { digest } = require('../relationalPhysiology/canonical');

async function requestById(db, input) {
  return db.get(`SELECT * FROM guardian_requests WHERE organization_id=? AND project_id=? AND operation_id=?`,
    [...scopeValues(input.scope), input.operationId]);
}
function blocked(code, row) {
  return { status: 'blocked', reasonCodes: [code], guardianship: present(row) };
}
function present(row) {
  if (!row) return null;
  return { operationId: row.operation_id, policyId: row.policy_id, policyVersion: row.policy_version,
    requestHash: row.request_hash, request: JSON.parse(row.request_json),
    validUntil: row.valid_until_ms, status: row.status,
    decidedBy: row.decided_by, decidedAt: row.decided_at_ms };
}
function assertBound(row, input) {
  if (row && row.request_hash !== input.requestHash) fail('RPE_OPERATION_ID_CONFLICT');
  if (row) assertMaterial(row);
}
function assertMaterial(row) {
  const request = JSON.parse(row.request_json);
  if (digest({ ...request, expectedRevision: request.expectedRevision ?? null }) !== row.request_hash) {
    fail('GUARDIAN_REQUEST_INTEGRITY');
  }
}
function signedDecision(row, policy) {
  return row.decided_by === policy.principal_id && Number.isSafeInteger(row.decided_at_ms)
    && row.decided_at_ms <= Date.now() && row.decided_at_ms < row.valid_until_ms;
}
async function prepareGuard(db, input) {
  const { request, requestHash } = input;
  const selector = { scope: request.scope, operationId: request.operationId };
  let row = await requestById(db, selector);
  assertBound(row, input);
  const policy = await db.get(`SELECT * FROM guardian_policies
    WHERE organization_id=? AND project_id=? AND dependent_id=?`,
    [...scopeValues(request.scope), request.actorId]);
  if (!policy) return row ? blocked('GUARDIAN_POLICY_UNAVAILABLE', row) : null;
  let pair;
  try {
    policyService.activePolicy(policy);
    pair = await policyService.pairFor(db, policy);
  } catch (error) { return blocked(error.code || 'GUARDIAN_RELATION_UNAVAILABLE', row); }
  if (!row) {
    const until = Math.min(policy.valid_until_ms, Date.now() + policy.approval_ttl_ms);
    await db.run(`INSERT INTO guardian_requests
      (organization_id,project_id,operation_id,policy_id,policy_version,pair_hash,
       request_hash,request_json,valid_until_ms,status) VALUES(?,?,?,?,?,?,?,?,?,'pending')`,
    [...scopeValues(request.scope), request.operationId, policy.id, policy.version,
      pair.hash, requestHash, JSON.stringify(request), until]);
    row = await requestById(db, selector);
  }
  return resolveGuard({ row, policy, pair });
}
function resolveGuard({ row, policy, pair }) {
  if (row.policy_id !== policy.id || row.policy_version !== policy.version || row.pair_hash !== pair.hash) {
    return blocked('GUARDIAN_APPROVAL_STALE', row);
  }
  if (Date.now() >= row.valid_until_ms) return blocked('GUARDIAN_APPROVAL_EXPIRED', row);
  if (row.status === 'rejected') return blocked('GUARDIAN_APPROVAL_REJECTED', row);
  if (row.status === 'pending') return { status: 'awaiting_guardian', guardianship: present(row) };
  if (!signedDecision(row, policy)) return blocked('GUARDIAN_DECISION_INVALID', row);
  const validUntil = Math.min(row.valid_until_ms, policy.valid_until_ms,
    ...pair.edges.map(edge => edge.metadata.validUntil ?? Number.MAX_SAFE_INTEGER));
  return { validUntil, guardianId: policy.guardian_id,
    guardianEdge: policy.guardian_edge, dependentEdge: policy.dependent_edge };
}
async function readRequest(input) {
  const principal = policyService.principalId(input.principal);
  const row = await requestById(input.db, input);
  if (!row) fail('GUARDIAN_REQUEST_NOT_FOUND');
  const policy = await policyService.policyById(input.db, { scope: input.scope, id: row.policy_id });
  if (policy.principal_id !== principal) fail('GUARDIAN_SIGNER_FORBIDDEN');
  assertMaterial(row);
  return present(row);
}
async function listRequests(input) {
  const principal = policyService.principalId(input.principal);
  const rows = await input.db.all(`SELECT r.* FROM guardian_requests r JOIN guardian_policies p
    ON p.organization_id=r.organization_id AND p.project_id=r.project_id AND p.id=r.policy_id
    WHERE r.organization_id=? AND r.project_id=? AND p.principal_id=? AND r.status='pending'
      AND p.state='active' AND p.version=r.policy_version AND r.valid_until_ms>? AND p.valid_until_ms>?
    ORDER BY r.valid_until_ms,r.operation_id LIMIT 100`, [...scopeValues(input.scope), principal, Date.now(), Date.now()]);
  rows.forEach(assertMaterial);
  return rows.map(present);
}
async function decideRequest(input) {
  const principal = policyService.principalId(input.principal);
  if (!['approved', 'rejected'].includes(input.decision)) fail('GUARDIAN_DECISION_INVALID');
  return withTransaction(input.db, async (db) => {
    const row = await requestById(db, input);
    if (!row) fail('GUARDIAN_REQUEST_NOT_FOUND');
    const policy = await policyService.policyById(db, { scope: input.scope, id: row.policy_id });
    if (principal !== policy.principal_id) fail('GUARDIAN_SIGNER_FORBIDDEN');
    if (input.requestHash !== row.request_hash) fail('GUARDIAN_REQUEST_HASH_MISMATCH');
    assertMaterial(row);
    policyService.activePolicy(policy);
    const pair = await policyService.pairFor(db, policy);
    if (policy.version !== row.policy_version || pair.hash !== row.pair_hash) fail('GUARDIAN_APPROVAL_STALE');
    if (Date.now() >= row.valid_until_ms) fail('GUARDIAN_APPROVAL_EXPIRED');
    if (row.status !== 'pending') {
      if (row.status !== input.decision) fail('GUARDIAN_DECISION_CONFLICT');
      return present(row);
    }
    await db.run(`UPDATE guardian_requests SET status=?,decided_by=?,decided_at_ms=?
      WHERE organization_id=? AND project_id=? AND operation_id=? AND status='pending'`,
    [input.decision, principal, Date.now(), ...scopeValues(input.scope), input.operationId]);
    return present(await requestById(db, input));
  });
}
function guardianAuthorization(guard, authorization) {
  if (!guard) return authorization;
  return { ...authorization,
    guardianRules: [{ relationId: guard.guardianEdge, dependentRelationId: guard.dependentEdge }],
    approvals: [{ signerId: guard.guardianId, operationId: authorization.operationId,
      requestHash: authorization.requestHash, validUntil: guard.validUntil, validated: true }] };
}

module.exports = { prepareGuard, readRequest, listRequests, decideRequest, guardianAuthorization, requestById, assertBound };
