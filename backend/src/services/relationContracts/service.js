'use strict';

const { withTransaction } = require('../../db');
const v = require('./validation');
const store = require('./store');
const relations = require('./relations');
const workflow = require('./workflow');

function transaction(db, task) {
  if (typeof db?.exec !== 'function') v.fail('TRANSACTION_REQUIRED');
  return withTransaction(db, task);
}
function operation(input, command) {
  const scope = { organizationId: input.scope.organizationId, projectId: input.scope.projectId };
  const actor = v.writePrincipal(input.principal);
  return { actor, action: input.action, operationId: command.operationId,
    details: operationDetails(command),
    requestHash: v.digest({ scope, actor, id: input.id, action: input.action, command }) };
}
function operationDetails(command) {
  const { operationId, artifact, ...details } = command;
  if (artifact) details.artifact = { sha256: artifact.sha256, mediaType: artifact.mediaType,
    bytes: Buffer.byteLength(artifact.content, 'utf8') };
  return details;
}
async function commitBeforeDeadline(db, input) {
  const result = await store.commit(db, input);
  workflow.checkDeadline(input.row, input.operation.action);
  return result;
}
function requestedRow(input, material) {
  const [organizationId, projectId] = v.scopeValues(input.scope);
  const actor = v.writePrincipal(input.principal);
  if (actor === material.supplierPrincipalId) v.fail('DISTINCT_PRINCIPALS_REQUIRED', 400);
  const terms = { scope: { organizationId, projectId }, clientPrincipalId: actor, request: material };
  const [clientEdge, supplierEdge] = relations.edgeIds(terms);
  return { organization_id: organizationId, project_id: projectId, id: material.id,
    client_agent_id: material.clientAgentId, supplier_agent_id: material.supplierAgentId,
    client_principal_id: actor, supplier_principal_id: material.supplierPrincipalId,
    client_edge: clientEdge, supplier_edge: supplierEdge, terms_json: JSON.stringify(terms),
    terms_hash: v.digest(terms), deadline_ms: material.validUntil, state: 'requested',
    version: 0, delivery_revision: 0, delivery_hash: null, accepted_hash: null, head_hash: '' };
}
async function createRequest(input) {
  const material = v.requestMaterial(input.request);
  v.writePrincipal(input.principal);
  v.assertBinding(input.principal, material.clientAgentId);
  const row = requestedRow(input, material);
  const op = operation({ ...input, id: row.id, action: 'request' }, material);
  return transaction(input.db, async db => {
    const prior = await store.replay(db, { scope: input.scope, operationId: op.operationId, requestHash: op.requestHash });
    if (prior) return prior;
    const exists = await db.get(`SELECT id FROM relation_contracts WHERE organization_id=? AND project_id=? AND id=?`,
      [...v.scopeValues(input.scope), row.id]);
    if (exists) v.fail('ID_CONFLICT');
    if (Date.now() >= row.deadline_ms) v.fail('EXPIRED');
    await relations.actorCurrent(db, { scope: input.scope, agentId: row.client_agent_id });
    await relations.createPair(db, row);
    await store.insert(db, row);
    if (Date.now() >= row.deadline_ms) v.fail('EXPIRED');
    return commitBeforeDeadline(db, { row, operation: op, previousVersion: 0 });
  });
}
async function act(input) {
  const command = v.commandMaterial(input.action, input.command);
  const op = operation(input, command);
  return transaction(input.db, async db => {
    const row = await store.load(db, input);
    const agentId = workflow.authorizedActor(input, row);
    const prior = await store.replay(db, { scope: input.scope, operationId: op.operationId, requestHash: op.requestHash });
    if (prior) return prior;
    if (command.expectedVersion !== row.version) v.fail('VERSION_CONFLICT');
    workflow.transitionAllowed(row, input);
    await relations.actorCurrent(db, { scope: input.scope, agentId });
    await workflow.apply(db, { row, command, actor: op.actor, action: input.action });
    workflow.checkDeadline(row, input.action);
    const previousVersion = row.version++;
    return commitBeforeDeadline(db, { row, operation: op, previousVersion });
  });
}
async function readContract(input) {
  return transaction(input.db, async db => {
    const row = await store.load(db, input);
    const role = workflow.participant(input.principal, row);
    v.assertBinding(input.principal, role === 'client' ? row.client_agent_id : row.supplier_agent_id);
    return { contract: store.snapshot(row), expired: Date.now() >= row.deadline_ms,
      history: await store.history(db, row) };
  });
}
async function readArtifact(input) {
  return transaction(input.db, async db => {
    const row = await store.load(db, input);
    const role = workflow.participant(input.principal, row);
    v.assertBinding(input.principal, role === 'client' ? row.client_agent_id : row.supplier_agent_id);
    return store.delivery(db, { scope: input.scope, id: row.id, revision: v.integer(input.revision, 32) });
  });
}
async function listContracts(input) {
  const principal = v.principalId(input.principal);
  const after = input.after ? v.text(input.after) : '';
  const rows = await input.db.all(`SELECT id,client_agent_id,supplier_agent_id,state,version,delivery_revision
    FROM relation_contracts WHERE organization_id=? AND project_id=? AND id>?
      AND (client_principal_id=? OR supplier_principal_id=?) ORDER BY id LIMIT 100`,
  [...v.scopeValues(input.scope), after, principal, principal]);
  return { contracts: rows, nextCursor: rows.length === 100 ? rows.at(-1).id : null };
}

module.exports = { createRequest, act, readContract, readArtifact, listContracts };
