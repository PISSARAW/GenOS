'use strict';

const { getDatabase, withTransaction } = require('../db');
const { encode } = require('./biologicalIntegrity');
const { objectMetadata, validateRelationMetadata } = require('./relationMetadataValidation');

function conflict(message) {
  throw Object.assign(new Error(message), { code: 'RELATION_OPERATION_CONFLICT' });
}

function sameScope(relation, input) {
  return (relation.organizationId ?? null) === (input.organizationId || null)
    && (relation.projectId ?? null) === (input.projectId || null);
}

function assertOwner(relation, input) {
  const service = require('./crossAgentRelationalService');
  const relationClass = input.relationClass || input.metadata?.relationClass
    || service.inferRelationClass(input.relationType);
  const matches = ['sourceAgentId', 'targetAgentId', 'relationType']
    .every((field) => relation[field] === input[field]);
  if (!matches || relation.relationClass !== relationClass || !sameScope(relation, input)) {
    conflict('Relation id belongs to another edge or scope.');
  }
  if ((relation.provenanceHash ?? null) !== (input.provenanceHash || null)) conflict('Relation provenance changed.');
}

async function ensureRelation(input) {
  if (!input.id) conflict('An idempotent relation requires an explicit id.');
  if (input.metadata !== undefined) objectMetadata(input.metadata);
  const service = require('./crossAgentRelationalService');
  const db = input.db || await getDatabase();
  return withTransaction(db, async (tx) => {
    const existing = await service.getRelation({ db: tx, id: input.id });
    if (!existing) return service.createRelation({ ...input, db: tx });
    assertOwner(existing, input);
    const metadata = { ...service.deriveProperties(input.relationType), ...input.metadata };
    validateRelationMetadata(metadata, { ...input, classes: service.RELATION_CLASSES });
    if (encode(existing.metadata) !== encode(metadata)) conflict('Relation operation content changed.');
    return existing;
  });
}

async function scopedRelation(input) {
  const relation = await require('./crossAgentRelationalService').getRelation(input);
  if (!relation || !sameScope(relation, input)) conflict('Relation is missing or outside the requested scope.');
  return relation;
}

async function writeMetadata(input) {
  const { db, relation, metadata } = input;
  const classes = require('./crossAgentRelationalService').RELATION_CLASSES;
  validateRelationMetadata(metadata, { ...relation, classes });
  const values = ['familiarity', 'interactionCount', 'sharedHistory', 'authority', 'trustForDomain',
    'commonGroundEstimate', 'epistemicIndependence', 'errorCorrelation', 'disclosureLevel',
    'preferredDialect', 'lastInteraction'].map((key) => metadata[key]);
  const result = await db.run(`UPDATE agent_relations SET familiarity=?, interaction_count=?,
    shared_history=?, authority=?, trust_for_domain=?, common_ground_estimate=?,
    epistemic_independence=?, error_correlation=?, disclosure_level=?, preferred_dialect=?,
    last_interaction=?, metadata_json=?, updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND json(metadata_json)=json(?) AND relation_type=?
      AND relation_class IS ? AND organization_id IS ? AND project_id IS ?`,
  [...values, JSON.stringify(metadata), relation.id, JSON.stringify(relation.metadata),
    relation.relationType, relation.relationClass, relation.organizationId, relation.projectId]);
  if (result.changes !== 1) conflict('Relation changed while its metadata was being updated.');
  return { ...relation, metadata };
}

module.exports = { ensureRelation, scopedRelation, writeMetadata, assertOwner, sameScope };
