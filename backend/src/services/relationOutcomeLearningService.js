'use strict';

const { outcomeOf } = require('./relationOutcomeReceipt');
const { aggregate } = require('./relationOutcomeAggregation');
const { isOperational } = require('./relationState');
const FRIENDSHIP_ORIGINS = new Set(['colleague', 'coworker', 'collaborator', 'neighbor']);
const LIMIT = 10000;

function requiredText(value, field) {
  const text = String(value || '').trim();
  if (!text) throw new Error(`${field} is required.`);
  return text;
}

async function loadRelation(db, relationId, scope) {
  const row = await db.get(`SELECT id, source_agent_id AS sourceAgentId,
    target_agent_id AS targetAgentId, relation_type AS relationType,
    relation_class AS relationClass, metadata_json AS metadataJson
    FROM agent_relations WHERE id=? AND organization_id=? AND project_id=?`,
  [relationId, scope.organizationId, scope.projectId]);
  if (!row) throw Object.assign(new Error('Relation is outside the requested scope.'), { code: 'RELATION_NOT_FOUND' });
  row.metadata = JSON.parse(row.metadataJson);
  if (!isOperational(row)) throw Object.assign(new Error('Relation is not active.'), { code: 'RELATION_INACTIVE' });
  return row;
}

async function evaluations(db, context) {
  const { relation, scope, domain } = context;
  const rows = await db.all(`SELECT id, score, result_json FROM evaluation_runs
    WHERE agent_id=? AND organization_id=? AND project_id=? AND benchmark=? ORDER BY id LIMIT ?`,
  [relation.targetAgentId, scope.organizationId, scope.projectId, `SocialWorld:${domain}`, LIMIT + 1]);
  if (rows.length > LIMIT) throw new Error('RELATION_OUTCOME_HISTORY_TOO_LARGE');
  return rows;
}

function friendshipState(context, summary) {
  const { relation, domain } = context;
  const qualified = summary.outcomes.length >= 3 && summary.trust >= 0.75;
  const prior = relation.metadata.friendship;
  if (qualified && FRIENDSHIP_ORIGINS.has(relation.relationType)) {
    return { type: 'friend', cls: 'social', promoted: true,
      friendship: { status: 'established', domain,
        originType: relation.relationType, originClass: relation.relationClass } };
  }
  if (relation.relationType === 'friend' && prior?.domain === domain && FRIENDSHIP_ORIGINS.has(prior.originType)) {
    return { type: qualified ? 'friend' : prior.originType, cls: qualified ? 'social' : prior.originClass,
      promoted: false, friendship: { ...prior, status: qualified ? 'established' : 'degraded' } };
  }
  return { type: relation.relationType, cls: relation.relationClass, promoted: false, friendship: prior };
}

function updatedMetadata(context, summary, state) {
  const { relation, domain } = context;
  const metadata = { ...relation.metadata, relationClass: state.cls,
    interactionCount: summary.outcomes.length, sharedHistory: summary.successes / (summary.outcomes.length || 1),
    familiarity: summary.trust ?? 0, trustForDomain: summary.trust ?? 0,
    trustByDomain: { ...relation.metadata.trustByDomain },
    learningEvidence: { ...relation.metadata.learningEvidence, [domain]: summary.outcomes.map((item) => item.id) },
    learningRejected: { ...relation.metadata.learningRejected, [domain]: summary.rejectedOutcomes } };
  if (summary.trust === null) delete metadata.trustByDomain[domain];
  else metadata.trustByDomain[domain] = summary.trust;
  if (state.friendship) metadata.friendship = friendshipEvidence(state.friendship, context, summary);
  return metadata;
}

function friendshipEvidence(friendship, context, summary) {
  if (friendship.domain !== context.domain) return friendship;
  return { ...friendship, evidenceRunIds: summary.outcomes.map((item) => item.id) };
}

function validateUpdate(metadata, state) {
  const classes = require('./crossAgentRelationalService').RELATION_CLASSES;
  require('./relationMetadataValidation').validateRelationMetadata(metadata, {
    relationType: state.type, relationClass: state.cls, classes });
  if (!classes[state.cls]?.types.has(state.type)) throw new Error('RELATION_OUTCOME_CLASS_INVALID');
}

async function persist(db, context, summary) {
  const state = friendshipState(context, summary);
  const metadata = updatedMetadata(context, summary, state);
  validateUpdate(metadata, state);
  const result = await db.run(`UPDATE agent_relations SET trust_for_domain=?, metadata_json=?,
    relation_type=?, relation_class=?, interaction_count=?, shared_history=?, familiarity=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=? AND metadata_json=?`,
  [metadata.trustForDomain, JSON.stringify(metadata), state.type, state.cls,
    metadata.interactionCount, metadata.sharedHistory, metadata.familiarity,
    context.relation.id, context.relation.metadataJson]);
  if (result.changes !== 1) throw new Error('RELATION_OUTCOME_WRITE_CONFLICT');
  return state;
}

async function recordEvaluationOutcome(input = {}) {
  const scope = { organizationId: requiredText(input.organizationId, 'organizationId'),
    projectId: requiredText(input.projectId, 'projectId') };
  const relationId = requiredText(input.relationId, 'relationId');
  const domain = requiredText(input.domain, 'domain');
  const evaluationRunId = requiredText(input.evaluationRunId, 'evaluationRunId');
  const db = input.db || await require('../db').getDatabase();
  return require('../db').withTransaction(db, async (tx) => {
    const relation = await loadRelation(tx, relationId, scope);
    const context = { relation, scope, domain };
    const rows = await evaluations(tx, context);
    const row = rows.find((item) => item.id === evaluationRunId);
    const current = outcomeOf(row || {}, context);
    const summary = aggregate(rows, context);
    const state = await persist(tx, context, summary);
    return { relationId, domain, evaluationRunId, current, ...summary,
      relationType: state.type, friendshipPromoted: state.promoted, persisted: true };
  });
}

module.exports = { recordEvaluationOutcome };
