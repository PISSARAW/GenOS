'use strict';

const { withTransaction } = require('../../db');
const { digest } = require('../relationalPhysiology/canonical');
const persistence = require('../relationPersistenceService');
const { isOperational } = require('../relationState');

function fail(code) { throw Object.assign(new Error(code), { code, status: 409 }); }
function identifier(value) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > 256) {
    fail('GUARDIAN_INVALID_IDENTIFIER');
  }
  return value;
}
function principalId(principal) {
  if (principal?.isAuthenticated !== true) fail('GUARDIAN_AUTHENTICATION_REQUIRED');
  return identifier(principal.keyId || principal.username);
}
function requireManager(principal) {
  const id = principalId(principal);
  const permissions = principal.permissions || [];
  if (!permissions.includes('all') && !permissions.includes('security:manage')) fail('GUARDIAN_POLICY_FORBIDDEN');
  return id;
}
function scopeValues(scope) { return [identifier(scope.organizationId), identifier(scope.projectId)]; }
async function policyById(db, input) {
  const row = await db.get(`SELECT * FROM guardian_policies
    WHERE organization_id=? AND project_id=? AND id=?`, [...scopeValues(input.scope), input.id]);
  if (!row) fail('GUARDIAN_POLICY_NOT_FOUND');
  return row;
}
async function scopedAgent(db, input) {
  const row = await db.get(`SELECT a.id,a.status FROM agents a JOIN workspaces w ON w.id=a.workspace_id
    WHERE a.id=? AND w.organization_id=? AND w.project_id=?`,
  [input.id, ...scopeValues(input.scope)]);
  if (!row || !['idle', 'running', 'Active'].includes(row.status)) fail('GUARDIAN_AGENT_UNAVAILABLE');
  return row;
}
async function pairFor(db, policy) {
  const scope = { organizationId: policy.organization_id, projectId: policy.project_id };
  const guardian = await persistence.scopedRelation({ db, ...scope, id: policy.guardian_edge });
  const dependent = await persistence.scopedRelation({ db, ...scope, id: policy.dependent_edge });
  const expected = [[guardian, policy.guardian_id, policy.dependent_id, 'guardian'],
    [dependent, policy.dependent_id, policy.guardian_id, 'dependent']];
  for (const [edge, source, target, type] of expected) {
    if (edge.sourceAgentId !== source || edge.targetAgentId !== target || edge.relationType !== type) {
      fail('GUARDIAN_PAIR_INVALID');
    }
    if (!isOperational(edge, Date.now())) fail('GUARDIAN_RELATION_UNAVAILABLE');
  }
  await scopedAgent(db, { scope, id: policy.guardian_id });
  await scopedAgent(db, { scope, id: policy.dependent_id });
  return { edges: [guardian, dependent], hash: digest(expected.map(([edge]) => edge)) };
}
function activePolicy(policy) {
  if (policy.state !== 'active' || Date.now() >= policy.valid_until_ms) fail('GUARDIAN_POLICY_UNAVAILABLE');
}
function installation(input) {
  const { scope, id, guardianId, dependentId, guardianPrincipalId, validUntil, approvalTtlMs } = input;
  scopeValues(scope);
  [id, guardianId, dependentId, guardianPrincipalId].forEach(identifier);
  if (guardianId === dependentId) fail('GUARDIAN_SELF_GUARDIANSHIP');
  if (!Number.isSafeInteger(validUntil) || validUntil <= Date.now()) fail('GUARDIAN_INVALID_EXPIRY');
  if (!Number.isSafeInteger(approvalTtlMs) || approvalTtlMs < 1 || approvalTtlMs > 300_000) fail('GUARDIAN_INVALID_TTL');
  return { scope: { organizationId: scope.organizationId, projectId: scope.projectId },
    id, guardianId, dependentId, guardianPrincipalId, validUntil, approvalTtlMs };
}
async function appendEvent(db, input) {
  const { policy, principal } = input;
  await db.run(`INSERT INTO guardian_policy_events VALUES(?,?,?,?,?,?,?)`,
    [policy.organization_id, policy.project_id, policy.id, policy.version,
      policy.state, principal, Date.now()]);
}
async function transitionPair(db, input) {
  const { policy, event, scope } = input;
  for (const id of [policy.guardian_edge, policy.dependent_edge]) {
    const edge = await persistence.scopedRelation({ db, ...scope, id });
    const metadata = edge.metadata;
    const next = require('../relationalPhysiology/lifecycle').transition({ type: edge.relationType,
      state: metadata.state ?? 'active', version: metadata.version ?? 0,
      updatedAt: metadata.updatedAtMs ?? 0, validFrom: metadata.validFrom ?? 0,
      validUntil: metadata.validUntil ?? null },
    { event, expectedVersion: metadata.version ?? 0, authorized: true, at: Date.now() });
    await persistence.writeMetadata({ db, relation: edge, metadata: { ...metadata,
      state: next.state, version: next.version, updatedAtMs: next.updatedAt } });
  }
}
async function installPolicy(input) {
  const installer = requireManager(input.principal);
  const material = installation(input);
  const hash = digest(material);
  return withTransaction(input.db, async (db) => {
    const prior = await db.get(`SELECT * FROM guardian_policies
      WHERE organization_id=? AND project_id=? AND id=?`, [...scopeValues(input.scope), input.id]);
    if (prior) {
      if (prior.installation_hash !== hash) fail('GUARDIAN_POLICY_CONFLICT');
      return prior;
    }
    await scopedAgent(db, { scope: input.scope, id: input.guardianId });
    await scopedAgent(db, { scope: input.scope, id: input.dependentId });
    const edgeIds = ['guardian', 'dependent'].map(type => `tutelle-${digest({ hash, type })}`);
    for (const [index, type] of ['guardian', 'dependent'].entries()) {
      await persistence.ensureRelation({ db, ...input.scope, id: edgeIds[index], relationType: type,
        sourceAgentId: index ? input.dependentId : input.guardianId,
        targetAgentId: index ? input.guardianId : input.dependentId,
        metadata: { state: 'active', version: 0, validUntil: input.validUntil } });
    }
    await db.run(`INSERT INTO guardian_policies VALUES(?,?,?,?,?,?,?,?,?,?,'active',0,?,?)`,
      [...scopeValues(input.scope), input.id, input.guardianId, input.dependentId,
        input.guardianPrincipalId, ...edgeIds, input.validUntil, input.approvalTtlMs, hash, installer]);
    const policy = await policyById(db, input);
    await appendEvent(db, { policy, principal: installer });
    return policy;
  });
}
async function changePolicy(input) {
  const manager = requireManager(input.principal);
  return withTransaction(input.db, async (db) => {
    const policy = await policyById(db, input);
    if (policy.version !== input.expectedVersion) fail('GUARDIAN_POLICY_VERSION_CONFLICT');
    const events = { suspend: ['active', 'suspended'], resume: ['suspended', 'active'],
      revoke: [['active', 'suspended'], 'revoked'] };
    const transition = events[input.event];
    if (!transition || ![].concat(transition[0]).includes(policy.state)) fail('GUARDIAN_POLICY_TRANSITION_INVALID');
    await db.run(`UPDATE guardian_policies SET state=?,version=version+1
      WHERE organization_id=? AND project_id=? AND id=? AND version=?`,
    [transition[1], ...scopeValues(input.scope), input.id, policy.version]);
    const next = await policyById(db, input);
    await transitionPair(db, { policy, event: input.event, scope: input.scope });
    await appendEvent(db, { policy: next, principal: manager });
    return next;
  });
}

module.exports = { installPolicy, changePolicy, policyById, scopeValues,
  principalId, requireManager, activePolicy, pairFor, fail };
