'use strict';

const { createHash } = require('node:crypto');
const { digest } = require('../relationalPhysiology/canonical');

function fail(code, status = 409) {
  throw Object.assign(new Error(`RELATION_CONTRACT_${code}`), { code: `RELATION_CONTRACT_${code}`, status });
}
function text(value, maximum = 256) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || value.length > maximum) fail('INVALID_TEXT', 400);
  return value;
}
function integer(value, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > maximum) fail('INVALID_INTEGER', 400);
  return value;
}
function object(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('INVALID_OBJECT', 400);
  if (Object.keys(value).some(key => !allowed.includes(key))) fail('UNKNOWN_FIELD', 400);
}
function sha256(value) { return createHash('sha256').update(value).digest('hex'); }
function hash(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) fail('INVALID_HASH', 400);
  return value;
}
function scopeValues(scope) { return [text(scope?.organizationId), text(scope?.projectId)]; }
function principalId(principal) {
  if (principal?.isAuthenticated !== true) fail('AUTHENTICATION_REQUIRED', 401);
  return text(principal.keyId || principal.username);
}
function writePrincipal(principal) {
  const id = principalId(principal);
  if (!principal.permissions?.some(permission => ['all', 'workspace:write'].includes(permission))) fail('WRITE_FORBIDDEN', 403);
  return id;
}
function assertBinding(principal, agentId) {
  if (principal.permissions?.includes('all')) return;
  if ((principal.username || principal.keyId) !== agentId) fail('AGENT_FORBIDDEN', 403);
}
function acceptance(value) {
  object(value, ['kind', 'hash']);
  if (value.kind === 'sha256') return { kind: value.kind, hash: hash(value.hash) };
  if (value.kind !== 'client_review' || value.hash !== undefined) fail('INVALID_ACCEPTANCE', 400);
  return { kind: value.kind };
}
function requestMaterial(value) {
  object(value, ['id', 'operationId', 'clientAgentId', 'supplierAgentId', 'supplierPrincipalId',
    'description', 'acceptance', 'validUntil', 'maxDeliveries']);
  const result = { id: text(value.id), operationId: text(value.operationId),
    clientAgentId: text(value.clientAgentId), supplierAgentId: text(value.supplierAgentId),
    supplierPrincipalId: text(value.supplierPrincipalId), description: text(value.description, 4096),
    acceptance: acceptance(value.acceptance), validUntil: integer(value.validUntil),
    maxDeliveries: integer(value.maxDeliveries ?? 3, 32) };
  if (result.clientAgentId === result.supplierAgentId || !result.maxDeliveries) fail('INVALID_PARTIES_OR_LIMIT', 400);
  return result;
}
const FIELDS = Object.freeze({ start: [], decline: ['reason'], deliver: ['artifact'],
  request_correction: ['deliveryRevision', 'artifactHash', 'reason'],
  accept: ['deliveryRevision', 'artifactHash'], close: [], cancel: ['reason'], expire: [] });
function commandMaterial(action, value) {
  if (!Object.hasOwn(FIELDS, action)) fail('UNKNOWN_ACTION', 400);
  object(value, ['operationId', 'expectedVersion', ...FIELDS[action]]);
  const command = { operationId: text(value.operationId), expectedVersion: integer(value.expectedVersion) };
  for (const field of FIELDS[action]) command[field] = commandField(field, value[field]);
  return command;
}
function commandField(field, value) {
  if (field === 'artifact') return artifact(value);
  if (field === 'deliveryRevision') return integer(value, 32);
  if (field === 'artifactHash') return hash(value);
  return text(value, 4096);
}
function artifact(value) {
  object(value, ['content', 'sha256', 'mediaType']);
  if (typeof value.content !== 'string' || Buffer.byteLength(value.content) > 65536) fail('ARTIFACT_SIZE', 400);
  if (!['text/plain', 'application/json'].includes(value.mediaType)) fail('ARTIFACT_MEDIA_TYPE', 400);
  if (sha256(Buffer.from(value.content, 'utf8')) !== hash(value.sha256)) fail('ARTIFACT_HASH_MISMATCH');
  if (value.mediaType === 'application/json') {
    try { JSON.parse(value.content); } catch { fail('ARTIFACT_JSON_INVALID', 400); }
  }
  return { content: value.content, sha256: value.sha256, mediaType: value.mediaType };
}

module.exports = { fail, text, integer, hash, sha256, digest, scopeValues, principalId,
  writePrincipal, assertBinding, requestMaterial, commandMaterial };
