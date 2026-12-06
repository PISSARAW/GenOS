'use strict';

const crypto = require('node:crypto');
const http = require('node:http');
const fixture = require('./agentRelationFixture.cjs');
const policy = require('../../src/services/guardianship/policy');
const requests = require('../../src/services/guardianship/requests');
const { publishGuardedReferences } = require('../../src/services/relationalPhysiology/executionBoundary');

const principal = { isAuthenticated: true, keyId: 'manager-key', permissions: ['all'] };
const guardian = { isAuthenticated: true, keyId: 'guardian-key', permissions: ['read'] };
const scope = fixture.scope;
const refs = [{ id: 'evidence', hash: 'evidence-v1', kind: 'evidence' }];

function policyInput(db, overrides = {}) {
  return { db, principal, scope, id: 'tutelle', guardianId: 'b', dependentId: 'a',
    guardianPrincipalId: guardian.keyId, validUntil: Date.now() + 300_000,
    approvalTtlMs: 300_000, ...overrides };
}
function communication(operationId) { return { operationId, receiverId: 'c', refs }; }
function publish(db, operationId = 'guarded-op') {
  return publishGuardedReferences({ db, scope, actorId: 'a', communication: communication(operationId) });
}
async function create(filename) {
  const context = await fixture.create(filename);
  await context.edge({ id: 'peer', sourceAgentId: 'a', targetAgentId: 'c', relationType: 'colleague' });
  await context.db.run(`INSERT INTO rpe_communication_grants VALUES (?,?,?,?,?,?,?)`,
    scope.organizationId, scope.projectId, 'a', 'c', JSON.stringify(refs), Date.now() + 300_000, 'semantic_ack');
  const input = policyInput(context.db);
  context.policy = await policy.installPolicy(input);
  return { ...context, installation: input };
}
async function approve(db, pending, decision = 'approved') {
  return requests.decideRequest({ db, scope, principal: guardian,
    operationId: pending.guardianship.operationId,
    requestHash: pending.guardianship.requestHash, decision });
}
async function seedKeys(db) {
  await db.run(`INSERT INTO mcp_tools(id,name,provider,category,risk_level,description)
    VALUES('guardian-worker-publish','genos_worker_publish','genos','Swarm Biomimicry','Low','Publish worker signal')
    ON CONFLICT(name) DO NOTHING`);
  for (const [id, label, role, permissions] of [
    ['manager-key', 'manager', 'admin', []], ['guardian-key', 'b', 'node', ['read']],
    ['dependent-key', 'a', 'node', ['read', 'mcp:execute_safe']]
  ]) {
    await db.run(`INSERT INTO access_keys(id,label,key_hash,role,permissions) VALUES(?,?,?,?,?)`,
      id, label, crypto.createHash('sha256').update(`test-${id}`).digest('hex'), role, JSON.stringify(permissions));
    await db.run(`INSERT INTO project_memberships(project_id,principal_id,role) VALUES(?,?,'member')`, scope.projectId, id);
  }
}
async function server() {
  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use(require('../../src/middleware/auth').requireAuthentication);
  app.use('/api/guardianships', require('../../src/routes/guardianRoutes'));
  app.use('/api', require('../../src/routes/mcpRoutes'));
  app.use('/api/signals', require('../../src/routes/signalDeliveryRoutes'));
  function errors(...args) { const [error, , res] = args; res.status(error.status || 500).json({ error: { code: error.code, message: error.message } }); }
  Object.defineProperty(errors, 'length', { value: 4 });
  app.use(errors);
  const listener = http.createServer(app);
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  return { listener, base: `http://127.0.0.1:${listener.address().port}`,
    close: () => new Promise(resolve => listener.close(resolve)) };
}
async function httpRequest(server, input) {
  const response = await fetch(`${server.base}${input.path}`, {
    method: input.method || 'POST', headers: {
      Authorization: `Bearer test-${input.key || 'dependent-key'}`,
      'Content-Type': 'application/json', 'X-Organization-Id': scope.organizationId,
      'X-Project-Id': input.projectId || scope.projectId
    }, body: input.body ? JSON.stringify(input.body) : undefined });
  return { status: response.status, body: await response.json() };
}
function toolBody(operationId) {
  return { toolName: 'genos_worker_publish', agentId: 'a',
    args: { signal_type: 'ligand', signal_data: {}, relational: communication(operationId) } };
}

module.exports = { create, policyInput, principal, guardian, scope, refs,
  publish, approve, seedKeys, server, httpRequest, toolBody };
