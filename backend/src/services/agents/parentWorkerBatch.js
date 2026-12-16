'use strict';

const { randomUUID } = require('node:crypto');
const assignments = require('../workerAssignmentContract');
const kinds = require('./workerKindService');
const runtime = require('./workerRuntimeLimitsService');
const store = require('../experimentalBudgetStore');
const ASSIGNMENT_FIELDS = ['workerKind','role','methodContract','specialtyNiche','nicheDomain','niche','domain',
  'hostContractId','hostCapabilities','hostId','recoveryLease'];

function fail(code) { throw Object.assign(new Error(code), { code }); }

function text(value, code) {
  if (typeof value !== 'string' || !value.trim() || value.length > 12000) fail(code);
  return value.trim();
}

function knownFields(value, fields, code) {
  if (!value || Array.isArray(value) || typeof value !== 'object') fail(code);
  if (Object.keys(value).some(key => !fields.includes(key))) fail(code);
}

function validatedAssignment(value) {
  knownFields(value, ASSIGNMENT_FIELDS, 'BATCH_ASSIGNMENT_FIELDS');
  if (!assignments.DELEGABLE_KINDS.includes(value.workerKind)) fail('BATCH_CHILD_KIND_FORBIDDEN');
  if (value.role && kinds.resolveWorkerKind(null, value.role) !== value.workerKind) fail('BATCH_ROLE_CONFLICT');
  return assignments.preparePromptAssignment(value);
}

function memberPlan(member, context) {
  knownFields(member, ['assignment','mission','tokens','selectionReason'], 'BATCH_MEMBER_FIELDS');
  const assignment = validatedAssignment(member.assignment);
  const native = runtime.isDeterministicWorkerMission(assignment);
  const tokens = allocation(member, { native, defaultTokens: context.defaultTokens });
  const contract = kinds.buildWorkerContract(assignment.workerKind,
    { ...assignment, workerAssignment: assignment, workerTokenLimit: tokens });
  if (tokens > contract.resources.maxTokens) fail('BATCH_WORKER_TOKEN_CEILING');
  return { workerId: 'parent-batch-worker-' + randomUUID(), assignment, tokens,
    mission: text(member.mission, 'BATCH_MISSION_REQUIRED'),
    selectionReason: text(member.selectionReason, 'BATCH_SELECTION_REASON_REQUIRED') };
}

function allocation(member, context) {
  const tokens = member.tokens ?? (context.native ? 0 : context.defaultTokens);
  if (!Number.isSafeInteger(tokens) || tokens < 0) fail('BATCH_INVALID_TOKENS');
  if (!context.native && tokens === 0) fail('BATCH_INVALID_TOKENS');
  if (context.native && tokens !== 0) fail('BATCH_NATIVE_MODEL_TOKENS');
  return tokens;
}

function assertBinding(request, context) {
  if (request.operation !== 'workers') fail('BATCH_OPERATION_REQUIRED');
  if (!Number.isSafeInteger(request.expectedRevision) || request.expectedRevision < 0
    || request.expectedRevision !== context.revision) fail('BATCH_STALE_REVISION');
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(request.requestId || '')) fail('BATCH_REQUEST_ID_INVALID');
  if (!/^[a-f0-9]{64}$/.test(context.catalogHash || '')) fail('BATCH_CATALOG_REQUIRED');
  if (request.catalogHash !== context.catalogHash) fail('BATCH_CATALOG_MISMATCH');
}

function assertWidth(workers, maximum) {
  if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 16) fail('BATCH_INVALID_PARALLEL_LIMIT');
  if (!Array.isArray(workers) || !workers.length || workers.length > maximum) fail('BATCH_PARALLEL_LIMIT');
}

function plan(request, context) {
  knownFields(request, ['operation','requestId','expectedRevision','catalogHash','workers'], 'BATCH_REQUEST_FIELDS');
  assertBinding(request, context);
  assertWidth(request.workers, context.maxParallel);
  const workers = request.workers.map(member => memberPlan(member, context));
  const tokens = workers.reduce((total, worker) => total + worker.tokens, 0);
  if (!Number.isSafeInteger(tokens)) fail('BATCH_INVALID_TOTAL');
  return { requestId: text(request.requestId, 'BATCH_REQUEST_ID_REQUIRED'),
    catalogHash: request.catalogHash, tokens, workers };
}

async function admit(db, context) {
  const scope = context.scope;
  const authority = require('../experimentalBudgetAuthority');
  await authority.authorize(db, { scope, budget: context.budget,
    mission: { agentId: context.parentId, orchestratorAgentId: context.parentId, missionId: scope.missionId } });
  const current = await store.status(db, scope.id);
  if (current.haltedReason || current.expired) fail('BATCH_COLLECTIVE_STOPPED');
  return current;
}

async function execute(db, context, request) {
  if (typeof context.runWorker !== 'function') fail('BATCH_NATIVE_DISPATCH_REQUIRED');
  const batch = plan(request, context);
  const current = await admit(db, context);
  if (batch.tokens > current.remainingTokens) fail('BATCH_COLLECTIVE_TOKENS_INSUFFICIENT');
  const settled = await Promise.allSettled(batch.workers.map(worker => Promise.resolve().then(() => context.runWorker(worker))));
  const results = settled.map((result, index) => ({ workerId: batch.workers[index].workerId,
    workerKind: batch.workers[index].assignment.workerKind, tokens: batch.workers[index].tokens,
    selectionReason: batch.workers[index].selectionReason,
    status: result.status, ...(result.status === 'fulfilled' ? { result: result.value }
      : { error: { code: result.reason?.code || 'BATCH_DISPATCH_FAILED', message: result.reason?.message || String(result.reason) } }) }));
  return { requestId: batch.requestId, catalogHash: batch.catalogHash, results,
    admission: 'Each CLI session must reserve atomically in the unchanged shared scope before spawn; group preflight is not a reservation.',
    candidateVerified: false, budget: await store.status(db, context.scope.id) };
}

module.exports = { plan, execute };
