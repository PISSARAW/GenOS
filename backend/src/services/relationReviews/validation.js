'use strict';

const { createHash } = require('node:crypto');
const { digest } = require('../relationalPhysiology/canonical');
const TYPES = ['verifier', 'reviewer', 'adversary', 'rival'];
function fail(code, status = 409) {
  throw Object.assign(new Error(`RELATION_REVIEW_${code}`), { code: `RELATION_REVIEW_${code}`, status });
}
function text(value, maximum = 256) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > maximum) fail('INVALID_TEXT', 400);
  return value;
}
function integer(value, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > maximum) fail('INVALID_INTEGER', 400);
  return value;
}
function object(value, fields) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('INVALID_OBJECT', 400);
  if (Object.keys(value).some(key => !fields.includes(key))) fail('UNKNOWN_FIELD', 400);
}
function hash(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) fail('INVALID_HASH', 400);
  return value;
}
function sha256(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
function scopeValues(scope) { return [text(scope?.organizationId), text(scope?.projectId)]; }
function scopeOf(row) { return { organizationId: row.organization_id, projectId: row.project_id }; }
function principalId(principal) {
  if (principal?.isAuthenticated !== true) fail('AUTHENTICATION_REQUIRED', 401);
  return text(principal.keyId || principal.username);
}
function writePrincipal(principal) {
  const id = principalId(principal);
  if (!principal.permissions?.some(p => ['all', 'workspace:write'].includes(p))) fail('WRITE_FORBIDDEN', 403);
  return id;
}
function binding(principal, agentId) {
  if (principal.permissions?.includes('all')) return;
  if ((principal.username || principal.keyId) !== agentId) fail('AGENT_FORBIDDEN', 403);
}
function source(value) {
  object(value, ['kind', 'content', 'sha256', 'contractId', 'revision']);
  hash(value.sha256);
  if (value.kind === 'inline') {
    if (value.contractId !== undefined || value.revision !== undefined) fail('INVALID_SOURCE', 400);
    if (typeof value.content !== 'string' || Buffer.byteLength(value.content) > 4096) fail('SOURCE_SIZE', 400);
    return { kind: value.kind, content: value.content, sha256: value.sha256 };
  }
  if (value.kind !== 'contract_delivery' || value.content !== undefined) fail('INVALID_SOURCE', 400);
  return { kind: value.kind, contractId: text(value.contractId), revision: integer(value.revision, 32), sha256: value.sha256 };
}
function request(value) {
  object(value, ['id', 'operationId', 'producerAgentId', 'criticAgentId', 'criticPrincipalId', 'relationType',
    'description', 'domainId', 'source', 'validUntil', 'maxRevisions', 'maxNativeRuns']);
  if (!TYPES.includes(value.relationType)) fail('INVALID_RELATION_TYPE', 400);
  if (value.domainId !== 'euclidean_modulo_v1') fail('DOMAIN_UNAVAILABLE', 400);
  const result = { id: text(value.id), operationId: text(value.operationId), producerAgentId: text(value.producerAgentId),
    criticAgentId: text(value.criticAgentId), criticPrincipalId: text(value.criticPrincipalId), relationType: value.relationType,
    description: text(value.description, 4096), domainId: value.domainId, source: source(value.source),
    validUntil: integer(value.validUntil), maxRevisions: integer(value.maxRevisions ?? 3, 8),
    maxNativeRuns: integer(value.maxNativeRuns ?? 24, 64) };
  if (result.producerAgentId === result.criticAgentId || !result.maxRevisions || result.maxNativeRuns < 2) fail('INVALID_LIMIT_OR_PARTIES', 400);
  return result;
}
const FIELDS = Object.freeze({ acknowledge: ['sourceRevision', 'sourceHash'],
  attest: ['sourceRevision', 'sourceHash', 'rationale'], challenge: ['sourceRevision', 'sourceHash', 'rationale'],
  compare: ['sourceRevision', 'sourceHash', 'rationale', 'alternative'],
  reproduce: ['sourceRevision', 'sourceHash', 'verdictHash'],
  respond: ['verdictHash', 'decision', 'rationale'], revise: ['source', 'rationale'],
  close: ['verdictHash'], cancel: ['rationale'], expire: [] });
function field(name, value) {
  if (name === 'sourceRevision') return integer(value, 8);
  if (['sourceHash', 'verdictHash'].includes(name)) return hash(value);
  if (['source', 'alternative'].includes(name)) return source(value);
  return text(value, 4096);
}
function command(action, value) {
  if (!Object.hasOwn(FIELDS, action)) fail('UNKNOWN_ACTION', 400);
  object(value, ['operationId', 'expectedVersion', ...FIELDS[action]]);
  const result = { operationId: text(value.operationId), expectedVersion: integer(value.expectedVersion, 128) };
  for (const name of FIELDS[action]) result[name] = field(name, value[name]);
  return result;
}

module.exports = { TYPES, fail, text, integer, object, hash, digest, sha256, scopeValues, scopeOf,
  principalId, writePrincipal, binding, request, command };
