'use strict';

const { getDatabase, withTransaction } = require('../db');
const persistence = require('./relationPersistenceService');
const { transition } = require('./relationalPhysiology/lifecycle');

async function transitionRelation(input) {
  const db = input.db || await getDatabase();
  return withTransaction(db, async (tx) => {
    const relation = await persistence.scopedRelation({ ...input, db: tx });
    await require('./agentAuthorityService').authorizeAgentControl(tx, {
      actorId: input.actorId, targetId: relation.sourceAgentId
    });
    const metadata = relation.metadata;
    const edge = { type: relation.relationType, state: metadata.state ?? 'active',
      version: metadata.version ?? 0, updatedAt: metadata.updatedAtMs ?? 0,
      validFrom: metadata.validFrom ?? 0, validUntil: metadata.validUntil ?? null };
    const next = transition(edge, { event: input.event, expectedVersion: input.expectedVersion,
      authorized: true, at: Date.now() });
    return persistence.writeMetadata({ db: tx, relation, metadata: { ...metadata,
      state: next.state, version: next.version, updatedAtMs: next.updatedAt,
      retainHistoricalDependence: next.retainHistoricalDependence } });
  });
}

module.exports = { transitionRelation };
