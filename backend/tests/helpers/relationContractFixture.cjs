'use strict';

const crypto = require('node:crypto');
const http = require('node:http');
const base = require('./agentRelationFixture.cjs');
const service = require('../../src/services/relationContracts/service');
const { sha256 } = require('../../src/services/relationContracts/validation');
const scope = base.scope;
const client = { isAuthenticated: true, keyId: 'contract-client', username: 'a', permissions: ['read', 'workspace:write'] };
const supplier = { isAuthenticated: true, keyId: 'contract-supplier', username: 'b', permissions: ['read', 'workspace:write'] };
const stranger = { isAuthenticated: true, keyId: 'contract-stranger', username: 'c', permissions: ['read', 'workspace:write'] };
const expectedContent = '{"sum":42,"count":3}\n';

function request(overrides = {}) {
  return { id: 'sum-contract', operationId: 'request-sum', clientAgentId: 'a', supplierAgentId: 'b',
    supplierPrincipalId: supplier.keyId, description: 'Return the sum and count of [7,14,21] as UTF-8 JSON followed by a newline.',
    acceptance: { kind: 'sha256', hash: sha256(expectedContent) },
    validUntil: Date.now() + 600_000, maxDeliveries: 3, ...overrides };
}
function artifact(content = expectedContent) {
  return { content, sha256: sha256(content), mediaType: 'application/json' };
}
async function create(filename) {
  const context = await base.create(filename);
  const terms = request();
  const created = await service.createRequest({ db: context.db, scope, principal: client, request: terms });
  return { ...context, terms, created };
}
function act(db, input) {
  return service.act({ db, scope, id: 'sum-contract', principal: supplier,
    ...input, command: { operationId: `${input.action}-${input.version}`, expectedVersion: input.version, ...input.command } });
}
async function started(context) { return act(context.db, { action: 'start', version: 0 }); }
async function delivered(context, content) {
  await started(context);
  return act(context.db, { action: 'deliver', version: 1, command: { artifact: artifact(content) } });
}
async function accepted(context) {
  await delivered(context);
  return act(context.db, { action: 'accept', version: 2, principal: client,
    command: { deliveryRevision: 1, artifactHash: sha256(expectedContent) } });
}
async function seedKeys(db) {
  for (const principal of [client, supplier, stranger]) {
    await db.run(`INSERT INTO access_keys(id,label,key_hash,role,permissions) VALUES(?,?,?,'node',?)`,
      principal.keyId, principal.username, crypto.createHash('sha256').update(`test-${principal.keyId}`).digest('hex'),
      JSON.stringify(principal.permissions));
    await db.run(`INSERT INTO project_memberships(project_id,principal_id,role) VALUES(?,?,'member')`, scope.projectId, principal.keyId);
  }
}
async function server() {
  const app = require('express')();
  app.use(require('express').json({ limit: '512kb' }));
  app.use(require('../../src/middleware/auth').requireAuthentication);
  app.use('/api/relation-contracts', require('../../src/routes/relationContractRoutes'));
  function errors(...args) {
    const [error, , res] = args;
    res.status(error.status || 500).json({ error: { code: error.code, message: error.message } });
  }
  Object.defineProperty(errors, 'length', { value: 4 });
  app.use(errors);
  const listener = http.createServer(app);
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${listener.address().port}/api/relation-contracts`,
    close: () => new Promise(resolve => listener.close(resolve)) };
}
async function httpRequest(server, input) {
  const response = await fetch(`${server.base}${input.path || ''}`, {
    method: input.method || 'POST', headers: {
      Authorization: `Bearer test-${input.key || client.keyId}`, 'Content-Type': 'application/json',
      'X-Organization-Id': scope.organizationId, 'X-Project-Id': input.projectId || scope.projectId },
    body: input.body ? JSON.stringify(input.body) : undefined });
  const binary = response.headers.get('content-type')?.includes('application/octet-stream');
  return { status: response.status,
    body: binary ? Buffer.from(await response.arrayBuffer()) : await response.json(),
    artifactHash: response.headers.get('x-artifact-sha256') };
}
function httpAction(server, input) {
  return httpRequest(server, { path: `/sum-contract/actions/${input.action}`, key: input.key || supplier.keyId,
    body: { operationId: `${input.action}-${input.version}`, expectedVersion: input.version, ...input.command } });
}

module.exports = { create, request, artifact, scope, client, supplier, stranger, expectedContent,
  act, started, delivered, accepted, seedKeys, server, httpRequest, httpAction, sha256 };
