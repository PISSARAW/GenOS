'use strict';

const v = require('./validation');
const { scopeOf } = require('./relations');
const COLUMNS = ['organization_id', 'project_id', 'id', 'client_agent_id', 'supplier_agent_id',
  'client_principal_id', 'supplier_principal_id', 'client_edge', 'supplier_edge', 'terms_json',
  'terms_hash', 'deadline_ms', 'state', 'version', 'delivery_revision', 'delivery_hash', 'accepted_hash', 'head_hash'];

function snapshot(row) {
  return { id: row.id, scope: scopeOf(row), clientAgentId: row.client_agent_id,
    supplierAgentId: row.supplier_agent_id, clientPrincipalId: row.client_principal_id,
    supplierPrincipalId: row.supplier_principal_id, request: JSON.parse(row.terms_json).request,
    termsHash: row.terms_hash, state: row.state, version: row.version,
    deliveryRevision: row.delivery_revision, deliveryHash: row.delivery_hash, acceptedHash: row.accepted_hash,
    relations: { client: row.client_edge, supplier: row.supplier_edge } };
}
async function insert(db, row) {
  await db.run(`INSERT INTO relation_contracts (${COLUMNS.join(',')})
    VALUES (${COLUMNS.map(() => '?').join(',')})`, COLUMNS.map(key => row[key]));
}
function checkedEvent(event) {
  const receipt = JSON.parse(event.receipt_json);
  const { receiptHash, ...core } = receipt;
  const saved = JSON.parse(event.snapshot_json);
  if (v.digest(core) !== receiptHash || v.digest(saved) !== receipt.snapshotHash) v.fail('RECEIPT_INTEGRITY');
  return { contract: saved, receipt };
}
async function load(db, input) {
  const row = await db.get(`SELECT * FROM relation_contracts WHERE organization_id=? AND project_id=? AND id=?`,
    [...v.scopeValues(input.scope), input.id]);
  if (!row) v.fail('NOT_FOUND', 404);
  if (v.digest(JSON.parse(row.terms_json)) !== row.terms_hash) v.fail('TERMS_INTEGRITY');
  if (row.deadline_ms !== JSON.parse(row.terms_json).request.validUntil) v.fail('TERMS_INTEGRITY');
  const event = await db.get(`SELECT * FROM relation_contract_events
    WHERE organization_id=? AND project_id=? AND contract_id=? AND version=?`,
  [...v.scopeValues(input.scope), row.id, row.version]);
  if (!event) v.fail('RECEIPT_INTEGRITY');
  const saved = checkedEvent(event);
  if (saved.receipt.receiptHash !== row.head_hash || v.digest(snapshot(row)) !== saved.receipt.snapshotHash) v.fail('PROJECTION_INTEGRITY');
  return row;
}
async function replay(db, input) {
  const event = await db.get(`SELECT * FROM relation_contract_events
    WHERE organization_id=? AND project_id=? AND operation_id=?`,
  [...v.scopeValues(input.scope), input.operationId]);
  if (!event) return null;
  if (event.request_hash !== input.requestHash) v.fail('OPERATION_CONFLICT');
  return { ...checkedEvent(event), replayed: true };
}
async function commit(db, input) {
  const { row, operation, previousVersion } = input;
  const contract = snapshot(row);
  const core = { schema: 'genos.relation-contract-event/v1', scope: scopeOf(row),
    operationId: operation.operationId, contractId: row.id, version: row.version,
    actorId: operation.actor, action: operation.action, at: Date.now(),
    requestHash: operation.requestHash, details: operation.details,
    snapshotHash: v.digest(contract), previousHash: row.head_hash };
  const receipt = { ...core, receiptHash: v.digest(core) };
  await db.run(`INSERT INTO relation_contract_events VALUES(?,?,?,?,?,?,?,?,?,?)`,
    [row.organization_id, row.project_id, operation.operationId, row.id, row.version,
      operation.actor, operation.action, operation.requestHash, JSON.stringify(receipt), JSON.stringify(contract)]);
  const updated = await db.run(`UPDATE relation_contracts SET state=?,version=?,delivery_revision=?,delivery_hash=?,accepted_hash=?,head_hash=?
    WHERE organization_id=? AND project_id=? AND id=? AND version=? AND head_hash=?`,
  [row.state, row.version, row.delivery_revision, row.delivery_hash, row.accepted_hash, receipt.receiptHash,
    row.organization_id, row.project_id, row.id, previousVersion, row.head_hash]);
  if (updated.changes !== 1) v.fail('VERSION_CONFLICT');
  return { contract, receipt, replayed: false };
}
async function saveDelivery(db, input) {
  const { row, artifact, actor } = input;
  await db.run(`INSERT INTO relation_contract_deliveries VALUES(?,?,?,?,?,?,?,?,?)`,
    [row.organization_id, row.project_id, row.id, row.delivery_revision,
      artifact.sha256, artifact.mediaType, Buffer.from(artifact.content, 'utf8'), actor, Date.now()]);
}
async function delivery(db, input) {
  const row = await db.get(`SELECT * FROM relation_contract_deliveries
    WHERE organization_id=? AND project_id=? AND contract_id=? AND revision=?`,
  [...v.scopeValues(input.scope), input.id, input.revision]);
  if (!row) v.fail('DELIVERY_NOT_FOUND', 404);
  if (!Buffer.isBuffer(row.content) || v.sha256(row.content) !== row.artifact_hash) v.fail('ARTIFACT_INTEGRITY');
  const event = await db.get(`SELECT * FROM relation_contract_events WHERE organization_id=? AND project_id=?
    AND contract_id=? AND action='deliver' AND json_extract(snapshot_json,'$.deliveryRevision')=?`,
  [...v.scopeValues(input.scope), input.id, input.revision]);
  if (!event) v.fail('ARTIFACT_INTEGRITY');
  const saved = checkedEvent(event);
  if (saved.contract.deliveryHash !== row.artifact_hash || saved.receipt.actorId !== row.supplier_principal_id
    || saved.receipt.details.artifact.mediaType !== row.media_type) v.fail('ARTIFACT_INTEGRITY');
  return row;
}
async function history(db, row) {
  const events = await db.all(`SELECT * FROM relation_contract_events
    WHERE organization_id=? AND project_id=? AND contract_id=? ORDER BY version LIMIT 129`,
  [row.organization_id, row.project_id, row.id]);
  if (events.length > 128 || events.length !== row.version + 1) v.fail('HISTORY_INTEGRITY');
  let previous = '';
  return events.map((event, version) => {
    const saved = checkedEvent(event);
    if (saved.receipt.version !== version || saved.receipt.previousHash !== previous) v.fail('HISTORY_INTEGRITY');
    previous = saved.receipt.receiptHash;
    return saved;
  });
}

module.exports = { insert, load, snapshot, replay, commit, saveDelivery, delivery, history };
