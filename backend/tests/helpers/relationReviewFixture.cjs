'use strict';

const http = require('node:http');
const crypto = require('node:crypto');
process.env.GENOS_EPISTEMIC_RECEIPT_SECRET = 'relation-review-tests-only-0123456789abcdef';
process.env.GENOS_EPISTEMIC_RECEIPT_KEY_ID = 'review-fixture';
const base = require('./agentRelationFixture.cjs');
const service = require('../../src/services/relationReviews/service');
const { sha256 } = require('../../src/services/relationReviews/validation');
const scope = base.scope;
const producer = { isAuthenticated: true, keyId: 'review-producer', username: 'a', permissions: ['read', 'workspace:write'] };
const critic = { isAuthenticated: true, keyId: 'review-critic', username: 'b', permissions: ['read', 'workspace:write'] };
const stranger = { isAuthenticated: true, keyId: 'review-stranger', username: 'c', permissions: ['read', 'workspace:write'] };
const BAD = 'a % b';
const GOOD = '((a % b) + b) % b';
function source(content = BAD) { return { kind: 'inline', content, sha256: sha256(content) }; }
function request(overrides = {}) {
  return { id: 'review', operationId: 'request-review', producerAgentId: 'a', criticAgentId: 'b',
    criticPrincipalId: critic.keyId, relationType: 'reviewer', description: 'Check the registered finite modulo contract.',
    domainId: 'euclidean_modulo_v1', source: source(), validUntil: Date.now() + 1_200_000,
    maxRevisions: 3, maxNativeRuns: 24, ...overrides };
}
async function create(options = {}) {
  const context = await base.create(options.filename);
  const terms = request(options.request);
  const created = await service.createRequest({ db: context.db, scope, principal: producer, request: terms });
  return { ...context, terms, created };
}
function act(context, action, command = {}) {
  const version = command.expectedVersion ?? context.state?.version ?? context.created.state.version;
  const ownerActions = ['respond', 'revise', 'close', 'cancel'];
  return service.act({ db: context.db, scope, id: 'review', action,
    principal: command.principal || (ownerActions.includes(action) ? producer : critic),
    command: commandBody(action, version, command) });
}
function commandBody(action, version, fields) {
  const { principal, ...body } = fields;
  return { operationId: `${action}-${version}`, expectedVersion: version, ...body };
}
async function acknowledged(ctx) {
  const result = await act(ctx, 'acknowledge', { sourceRevision: 1, sourceHash: ctx.terms.source.sha256 });
  ctx.state = result.state; return result;
}
async function judged(ctx) {
  await acknowledged(ctx);
  const action = { verifier: 'attest', reviewer: 'attest', adversary: 'challenge', rival: 'compare' }[ctx.terms.relationType];
  const result = await act(ctx, action, { sourceRevision: 1, sourceHash: ctx.state.sourceHash, rationale: 'Native postconditions checked.',
    ...(action === 'compare' ? { alternative: source(GOOD) } : {}) });
  ctx.state = result.state; return result;
}
function read(ctx, principal = producer) { return service.read({ db: ctx.db, scope, id: 'review', principal }); }
async function seedKeys(db) {
  for (const p of [producer, critic, stranger]) {
    await db.run(`INSERT INTO access_keys(id,label,key_hash,role,permissions) VALUES(?,?,?,'node',?)`,
      p.keyId, p.username, crypto.createHash('sha256').update(`test-${p.keyId}`).digest('hex'), JSON.stringify(p.permissions));
    await db.run(`INSERT INTO project_memberships(project_id,principal_id,role) VALUES(?,?,'member')`, scope.projectId, p.keyId);
  }
}
async function server() {
  const app = require('express')();
  app.use(require('express').json({ limit: '256kb' }));
  app.use(require('../../src/middleware/auth').requireAuthentication);
  app.use('/api/relation-reviews', require('../../src/routes/relationReviewRoutes'));
  function errors(...args) { const [error, , res] = args; res.status(error.status || 500).json({ error: { code: error.code, message: error.message } }); }
  Object.defineProperty(errors, 'length', { value: 4 }); app.use(errors);
  const listener = http.createServer(app);
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${listener.address().port}/api/relation-reviews`,
    close: () => new Promise(resolve => listener.close(resolve)) };
}
async function httpRequest(server, input) {
  const response = await fetch(`${server.base}${input.path || ''}`, {
    method: input.method || 'POST', headers: { Authorization: `Bearer test-${input.key || producer.keyId}`,
      'Content-Type': 'application/json', 'X-Organization-Id': scope.organizationId,
      'X-Project-Id': input.projectId || scope.projectId }, body: input.body ? JSON.stringify(input.body) : undefined });
  return { status: response.status, body: await response.json() };
}
function httpAction(server, action, input) {
  const { key, ...command } = input;
  return httpRequest(server, { path: `/review/actions/${action}`, key: key || critic.keyId,
    body: commandBody(action, command.expectedVersion, command) });
}
module.exports = { create, request, source, act, read, acknowledged, judged, seedKeys,
  server, httpRequest, httpAction, scope, producer, critic, stranger, BAD, GOOD, sha256 };
