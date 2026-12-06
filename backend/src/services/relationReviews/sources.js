'use strict';

const v = require('./validation');

async function resolve(input, descriptor) {
  let bytes;
  let origin;
  if (descriptor.kind === 'inline') {
    bytes = Buffer.from(descriptor.content, 'utf8');
    origin = { kind: 'authenticated_upload', principalId: v.principalId(input.principal) };
  } else {
    const contracts = require('../relationContracts/service');
    let delivery;
    let history;
    try {
      delivery = await contracts.readArtifact({ ...input, id: descriptor.contractId, revision: descriptor.revision });
      history = await contracts.readContract({ ...input, id: descriptor.contractId });
    } catch { v.fail('CONTRACT_SOURCE_UNAVAILABLE', 403); }
    const event = history.history.find(item => item.receipt.action === 'deliver' && item.contract.deliveryRevision === descriptor.revision);
    if (!event) v.fail('SOURCE_INTEGRITY');
    bytes = delivery.content;
    origin = { kind: 'contract_delivery', contractId: descriptor.contractId, revision: descriptor.revision,
      supplierPrincipalId: delivery.supplier_principal_id, receiptHash: event.receipt.receiptHash,
      scope: { organizationId: input.scope.organizationId, projectId: input.scope.projectId } };
  }
  if (bytes.length > 4096 || v.sha256(bytes) !== descriptor.sha256) v.fail('SOURCE_HASH_MISMATCH');
  try { require('../epistemic/codeExpressionCompiler').compile(bytes.toString('utf8')); }
  catch { v.fail('SOURCE_OUTSIDE_LANGUAGE', 400); }
  return { bytes, hash: descriptor.sha256, origin, bindingHash: v.digest({ hash: descriptor.sha256, origin }) };
}
async function save(db, input) {
  const { state, slot, source } = input;
  await db.run(`INSERT INTO relation_review_sources VALUES(?,?,?,?,?,?,?,?,?)`,
    [...v.scopeValues(state.scope), state.id, state.revision, slot, source.bytes, source.hash,
      JSON.stringify(source.origin), source.bindingHash]);
}
async function load(db, input) {
  const row = await db.get(`SELECT * FROM relation_review_sources
    WHERE organization_id=? AND project_id=? AND review_id=? AND revision=? AND slot=?`,
  [...v.scopeValues(input.scope), input.id, input.revision, input.slot || 'target']);
  if (!row) v.fail('SOURCE_NOT_FOUND', 404);
  const origin = JSON.parse(row.origin_json);
  if (!Buffer.isBuffer(row.content) || v.sha256(row.content) !== row.content_hash
    || v.digest({ hash: row.content_hash, origin }) !== row.binding_hash) v.fail('SOURCE_INTEGRITY');
  return { bytes: row.content, hash: row.content_hash, origin, bindingHash: row.binding_hash };
}
function publicSource(source) {
  return { content: source.bytes.toString('utf8'), sha256: source.hash, origin: source.origin, bindingHash: source.bindingHash };
}

module.exports = { resolve, save, load, publicSource };
