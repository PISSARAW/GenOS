'use strict';

const v = require('./validation');
const store = require('./store');
const relations = require('./relations');
const TERMINAL = ['closed', 'rejected', 'cancelled', 'expired'];
const ROLES = Object.freeze({ start: 'supplier', decline: 'supplier', deliver: 'supplier',
  request_correction: 'client', accept: 'client', close: 'client', cancel: 'client', expire: 'either' });
const STATES = Object.freeze({ start: ['requested'], decline: ['requested'],
  deliver: ['in_progress', 'correction_requested'], request_correction: ['delivered'],
  accept: ['delivered'], close: ['accepted'],
  cancel: ['requested', 'in_progress', 'delivered', 'correction_requested'],
  expire: ['requested', 'in_progress', 'delivered', 'correction_requested'] });

function participant(principal, row) {
  const actor = v.principalId(principal);
  if (actor === row.client_principal_id) return 'client';
  if (actor === row.supplier_principal_id) return 'supplier';
  v.fail('PARTY_FORBIDDEN', 403);
}
function authorizedActor(input, row) {
  const role = participant(input.principal, row);
  const expected = ROLES[input.action];
  if (!expected) v.fail('UNKNOWN_ACTION', 400);
  if (expected !== 'either' && role !== expected) v.fail('ROLE_FORBIDDEN', 403);
  const agentId = role === 'client' ? row.client_agent_id : row.supplier_agent_id;
  v.assertBinding(input.principal, agentId);
  return agentId;
}
function transitionAllowed(row, input) {
  if (!STATES[input.action].includes(row.state)) v.fail('STATE_CONFLICT');
  checkDeadline(row, input.action);
}
function checkDeadline(row, action) {
  if (action === 'expire') {
    if (Date.now() < row.deadline_ms) v.fail('NOT_EXPIRED');
    return;
  }
  if (action !== 'close' && Date.now() >= row.deadline_ms) v.fail('EXPIRED');
}
async function boundDelivery(db, input) {
  const { row, command } = input;
  if (command.deliveryRevision !== row.delivery_revision) v.fail('DELIVERY_REVISION_CONFLICT');
  const delivered = await store.delivery(db, { scope: relations.scopeOf(row), id: row.id, revision: row.delivery_revision });
  if (delivered.artifact_hash !== row.delivery_hash) v.fail('ARTIFACT_INTEGRITY');
  if (command.artifactHash !== delivered.artifact_hash) v.fail('DELIVERY_HASH_CONFLICT');
  return delivered;
}
function admission(row, delivered) {
  const acceptance = JSON.parse(row.terms_json).request.acceptance;
  if (acceptance.kind === 'sha256' && acceptance.hash !== delivered.artifact_hash) v.fail('ACCEPTANCE_FAILED');
  return delivered.artifact_hash;
}
async function deliver(db, input) {
  const { row, command, actor } = input;
  const maximum = JSON.parse(row.terms_json).request.maxDeliveries;
  if (row.delivery_revision >= maximum) v.fail('DELIVERY_LIMIT');
  row.delivery_revision += 1;
  row.delivery_hash = command.artifact.sha256;
  await store.saveDelivery(db, { row, artifact: command.artifact, actor });
  row.state = 'delivered';
}
async function review(db, input) {
  const { row, command, action } = input;
  const delivered = await boundDelivery(db, input);
  if (action === 'request_correction') {
    if (row.delivery_revision >= JSON.parse(row.terms_json).request.maxDeliveries) v.fail('DELIVERY_LIMIT');
    row.state = 'correction_requested';
    return;
  }
  row.accepted_hash = admission(row, delivered);
  row.state = 'accepted';
}
async function close(db, input) {
  const { row } = input;
  const delivered = await store.delivery(db, { scope: relations.scopeOf(row), id: row.id, revision: row.delivery_revision });
  if (row.delivery_hash !== delivered.artifact_hash || row.accepted_hash !== admission(row, delivered)) v.fail('ACCEPTANCE_INTEGRITY');
  row.state = 'closed';
}
async function apply(db, input) {
  const { row, action } = input;
  if (!['close', 'expire', 'cancel'].includes(action)) await relations.requirePair(db, row);
  const handler = { deliver, accept: review, request_correction: review, close }[action];
  if (handler) await handler(db, input);
  else row.state = { start: 'in_progress', decline: 'rejected', cancel: 'cancelled', expire: 'expired' }[action];
  if (action === 'start') await relations.changePair(db, { row, event: 'admit' });
  if (TERMINAL.includes(row.state)) await relations.changePair(db, { row, event: 'revoke' });
}

module.exports = { participant, authorizedActor, transitionAllowed, checkDeadline, apply };
