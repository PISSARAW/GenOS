'use strict';

const { scopeValues, fail, digest } = require('./validation');
const persistence = require('../relationPersistenceService');
const { isOperational } = require('../relationState');
const { transition } = require('../relationalPhysiology/lifecycle');

function scopeOf(row) { return { organizationId: row.organization_id, projectId: row.project_id }; }
async function activeAgent(db, input) {
  const row = await db.get(`SELECT a.id,a.status FROM agents a JOIN workspaces w ON w.id=a.workspace_id
    WHERE a.id=? AND w.organization_id=? AND w.project_id=?`, [input.id, ...scopeValues(input.scope)]);
  if (!row || !['idle', 'running', 'Active'].includes(row.status)) fail('AGENT_UNAVAILABLE');
}
async function actorCurrent(db, input) {
  await activeAgent(db, { id: input.agentId, scope: input.scope });
  await require('../agentAuthorityService').authorizeAgentControl(db, { actorId: input.agentId, targetId: input.agentId });
}
async function createPair(db, row) {
  const scope = scopeOf(row);
  for (const id of [row.client_agent_id, row.supplier_agent_id]) await activeAgent(db, { scope, id });
  for (const [index, type] of ['client', 'supplier'].entries()) {
    await persistence.ensureRelation({ db, ...scope,
      id: index ? row.supplier_edge : row.client_edge, relationType: type,
      sourceAgentId: index ? row.supplier_agent_id : row.client_agent_id,
      targetAgentId: index ? row.client_agent_id : row.supplier_agent_id,
      metadata: { state: 'proposed', version: 0, validUntil: row.deadline_ms, contractId: row.id } });
  }
}
function edgeIds(material) {
  return ['client', 'supplier'].map(type => `contract-${digest({ material, type })}`);
}
async function pair(db, row) {
  const scope = scopeOf(row);
  const edges = [];
  for (const [index, type] of ['client', 'supplier'].entries()) {
    let edge;
    try { edge = await persistence.scopedRelation({ db, ...scope, id: index ? row.supplier_edge : row.client_edge }); }
    catch (error) { if (error.code === 'RELATION_OPERATION_CONFLICT') fail('RELATION_UNAVAILABLE'); throw error; }
    assertEdge(edge, { row, type, index });
    edges.push(edge);
  }
  return edges;
}
function assertEdge(edge, { row, type, index }) {
  const source = index ? row.supplier_agent_id : row.client_agent_id;
  const target = index ? row.client_agent_id : row.supplier_agent_id;
  if (edge.sourceAgentId !== source || edge.targetAgentId !== target || edge.relationType !== type) fail('RELATION_MISMATCH');
  if (edge.metadata.contractId !== row.id) fail('RELATION_MISMATCH');
}
async function requirePair(db, row) {
  const edges = await pair(db, row);
  const expected = row.state === 'requested' ? 'proposed' : 'active';
  for (const edge of edges) {
    if ((edge.metadata.state ?? 'active') !== expected) fail('RELATION_UNAVAILABLE');
    if (!isOperational({ metadata: { ...edge.metadata, state: 'active' } })) fail('RELATION_UNAVAILABLE');
  }
  for (const id of [row.client_agent_id, row.supplier_agent_id]) await activeAgent(db, { scope: scopeOf(row), id });
  return edges;
}
async function changePair(db, input) {
  const edges = await pair(db, input.row);
  for (const edge of edges) {
    if (input.event === 'revoke' && ['revoked', 'expired'].includes(edge.metadata.state)) continue;
    const metadata = edge.metadata;
    const next = transition({ type: edge.relationType, state: metadata.state ?? 'active',
      version: metadata.version ?? 0, updatedAt: metadata.updatedAtMs ?? 0,
      validFrom: metadata.validFrom ?? 0, validUntil: metadata.validUntil ?? null },
    { event: input.event, expectedVersion: metadata.version ?? 0, authorized: true, at: Date.now() });
    await persistence.writeMetadata({ db, relation: edge, metadata: { ...metadata,
      state: next.state, version: next.version, updatedAtMs: next.updatedAt } });
  }
}

module.exports = { scopeOf, activeAgent, actorCurrent, createPair, edgeIds, requirePair, changePair };
