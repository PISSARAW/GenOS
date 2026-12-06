'use strict';

const v = require('./validation');
const persistence = require('../relationPersistenceService');
const { isOperational } = require('../relationState');
const { transition } = require('../relationalPhysiology/lifecycle');

async function active(db, input) {
  const row = await db.get(`SELECT a.id,a.status FROM agents a JOIN workspaces w ON w.id=a.workspace_id
    WHERE a.id=? AND w.organization_id=? AND w.project_id=?`, [input.agentId, ...v.scopeValues(input.scope)]);
  if (!row || !['idle', 'running', 'Active'].includes(row.status)) v.fail('AGENT_UNAVAILABLE');
}
async function current(db, input) {
  await active(db, input);
  await require('../agentAuthorityService').authorizeAgentControl(db, { targetId: input.agentId, actorId: input.agentId });
}
async function create(db, state) {
  for (const agentId of [state.producer.agentId, state.critic.agentId]) await active(db, { scope: state.scope, agentId });
  await persistence.ensureRelation({ db, ...state.scope, id: state.edgeId,
    sourceAgentId: state.critic.agentId, targetAgentId: state.producer.agentId,
    relationType: state.critic.type, metadata: { state: 'proposed', version: 0,
      validUntil: state.request.validUntil, reviewId: state.id } });
}
async function edge(db, state) {
  let row;
  try { row = await persistence.scopedRelation({ db, ...state.scope, id: state.edgeId }); }
  catch (error) { if (error.code === 'RELATION_OPERATION_CONFLICT') v.fail('RELATION_UNAVAILABLE'); throw error; }
  if (row.sourceAgentId !== state.critic.agentId || row.targetAgentId !== state.producer.agentId
    || row.relationType !== state.critic.type || row.metadata.reviewId !== state.id) v.fail('RELATION_MISMATCH');
  return row;
}
async function requireActive(db, state) {
  const row = await edge(db, state);
  const expected = state.revision === 1 && state.ackRevision === 0 && state.status === 'requested' ? 'proposed' : 'active';
  if (row.metadata.state !== expected || !isOperational({ metadata: { ...row.metadata, state: 'active' } })) v.fail('RELATION_UNAVAILABLE');
  for (const agentId of [state.producer.agentId, state.critic.agentId]) await active(db, { scope: state.scope, agentId });
}
async function change(db, input) {
  const row = await edge(db, input.state);
  if (input.event === 'revoke' && ['revoked', 'expired'].includes(row.metadata.state)) return;
  if (input.event === 'admit' && row.metadata.state === 'active') return;
  const m = row.metadata;
  const next = transition({ type: row.relationType, state: m.state, version: m.version ?? 0,
    updatedAt: m.updatedAtMs ?? 0, validFrom: m.validFrom ?? 0, validUntil: m.validUntil ?? null },
  { event: input.event, expectedVersion: m.version ?? 0, at: Date.now(), authorized: true });
  await persistence.writeMetadata({ db, relation: row, metadata: { ...m,
    state: next.state, version: next.version, updatedAtMs: next.updatedAt } });
}

module.exports = { active, current, create, requireActive, change };
