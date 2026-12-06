'use strict';

const { withTransaction } = require('../../db');
const v = require('./validation');
const sources = require('./sources');
const store = require('./store');
const workflow = require('./workflow');
const relations = require('./relations');
const native = require('./native');
const domain = require('../epistemic/codePostconditionContract');

function transaction(db, task) {
  if (typeof db?.exec !== 'function') v.fail('TRANSACTION_REQUIRED');
  return withTransaction(db, task);
}
function operation(input, command) {
  const actor = v.writePrincipal(input.principal);
  return { actor, operationId: command.operationId, action: input.action,
    requestHash: v.digest({ scope: input.scope, id: input.id, actor, action: input.action, command }) };
}
function initial(input, request, source) {
  const principal = v.writePrincipal(input.principal);
  if (principal === request.criticPrincipalId) v.fail('DISTINCT_PRINCIPALS_REQUIRED', 400);
  return { id: request.id, scope: { organizationId: input.scope.organizationId, projectId: input.scope.projectId },
    producer: { agentId: request.producerAgentId, principalId: principal },
    critic: { agentId: request.criticAgentId, principalId: request.criticPrincipalId, type: request.relationType },
    request: { description: request.description, domainId: request.domainId, domainHash: domain.hash(),
      validUntil: request.validUntil, maxRevisions: request.maxRevisions, maxNativeRuns: request.maxNativeRuns },
    edgeId: `review-${v.digest({ scope: input.scope, id: request.id })}`, status: 'requested', version: 0,
    revision: 1, ackRevision: 0, sourceHash: source.hash, sourceBindingHash: source.bindingHash,
    verdictHash: null, followup: null, nativeRuns: 0, reproduced: [], resolution: null, promotionAllowed: false };
}
async function present(db, result) {
  const verdict = result.state.verdictHash ? await workflow.proof(db, { state: result.state,
    revision: result.state.revision, hash: result.state.verdictHash }) : null;
  return { ...result, verdict };
}
async function commit(db, input) {
  const result = await store.commit(db, input);
  const hydrated = await present(db, result);
  workflow.deadline(input.state, input.operation.action);
  return hydrated;
}
async function createRequest(input) {
  v.writePrincipal(input.principal);
  v.scopeValues(input.scope);
  const request = v.request(input.request);
  v.binding(input.principal, request.producerAgentId);
  const op = operation({ ...input, id: request.id, action: 'request' }, request);
  return transaction(input.db, async db => {
    const prior = await store.replay(db, { ...op, scope: input.scope });
    if (prior) return present(db, prior);
    const exists = await db.get('SELECT id FROM relation_reviews WHERE organization_id=? AND project_id=? AND id=?',
      [...v.scopeValues(input.scope), request.id]);
    if (exists) v.fail('ID_CONFLICT');
    const source = await sources.resolve({ ...input, db }, request.source);
    const state = initial(input, request, source);
    workflow.deadline(state, 'request');
    await relations.current(db, { scope: state.scope, agentId: state.producer.agentId });
    await relations.create(db, state);
    await store.insert(db, state);
    await sources.save(db, { state, source, slot: 'target' });
    return commit(db, { state, operation: op, previousVersion: 0, head: '', details: { source: sources.publicSource(source) } });
  });
}
async function act(input) {
  const command = v.command(input.action, input.command);
  const op = operation(input, command);
  return transaction(input.db, async db => {
    const { state, head } = await store.load(db, input);
    const agentId = workflow.authorize(input, state);
    const prior = await store.replay(db, { ...op, scope: input.scope });
    if (prior) return present(db, prior);
    if (command.expectedVersion !== state.version) v.fail('VERSION_CONFLICT');
    workflow.allowed(state, input.action);
    await relations.current(db, { scope: state.scope, agentId });
    const details = await workflow.apply(db, { ...input, db, state, command, operation: op });
    await relations.current(db, { scope: state.scope, agentId });
    if (!['close', 'cancel', 'expire'].includes(input.action)) await relations.requireActive(db, state);
    const previousVersion = state.version++;
    return commit(db, { state, head, operation: op, previousVersion, details });
  });
}
async function read(input) {
  return transaction(input.db, async db => {
    const { state } = await store.load(db, input);
    workflow.role(input, state);
    const history = await store.history(db, state);
    for (const item of history) {
      if (item.state.verdictHash) await workflow.proof(db, { state: item.state, revision: item.state.revision, hash: item.state.verdictHash });
      if (item.event.details.reproduction) native.validate(item.event.details.reproduction);
    }
    return { ...(await present(db, { state })), history, deadlineElapsed: Date.now() >= state.request.validUntil };
  });
}
async function source(input) {
  return transaction(input.db, async db => {
    const { state } = await store.load(db, input);
    workflow.role(input, state);
    return sources.publicSource(await sources.load(db, { ...input, revision: v.integer(input.revision, 8) }));
  });
}
async function recipe(input) {
  return transaction(input.db, async db => {
    const { state } = await store.load(db, input);
    workflow.role(input, state);
    const revision = v.integer(input.revision, 8);
    const p = await workflow.proof(db, { state, revision });
    const s = await sources.load(db, { ...input, revision });
    return native.recipe(state, s, p);
  });
}
async function list(input) {
  const actor = v.principalId(input.principal);
  const rows = await input.db.all(`SELECT id,state_json FROM relation_reviews WHERE organization_id=? AND project_id=? AND id>?
    AND (json_extract(state_json,'$.producer.principalId')=? OR json_extract(state_json,'$.critic.principalId')=?) ORDER BY id LIMIT 100`,
  [...v.scopeValues(input.scope), input.after ? v.text(input.after) : '', actor, actor]);
  return { reviews: rows.map(row => { const s = JSON.parse(row.state_json); return { id: s.id, status: s.status, version: s.version, revision: s.revision }; }),
    nextCursor: rows.length === 100 ? rows.at(-1).id : null };
}

module.exports = { createRequest, act, read, source, recipe, list };
