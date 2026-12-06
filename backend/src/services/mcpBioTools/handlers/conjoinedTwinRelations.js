'use strict';

const { getDatabase, withTransaction } = require('../../../db');
const relations = require('../../crossAgentRelationalService');
const persistence = require('../../relationPersistenceService');
const { digest } = require('../../biologicalIntegrity');

function reference(args) {
  return { id: relations.stableRelationId('twin', `conjoined:${args.pair_id}`),
    organizationId: args.organization_id, projectId: args.project_id };
}

async function bind(input) {
  const { args, pairId, twinA, twinB, initialPool, organs } = input;
  return persistence.ensureRelation({ ...reference(args), sourceAgentId: twinA, targetAgentId: twinB,
    relationType: 'twin', metadata: { pairId, subtype: 'conjoined', status: 'active', state: 'active',
      version: 0, sharedOrgans: organs, bindingHash: digest({ twinA, twinB, initialPool, organs }) } });
}

async function read(args) {
  return persistence.scopedRelation({ ...reference(args), db: await getDatabase() });
}

async function sever(args) {
  const db = await getDatabase();
  return withTransaction(db, async (tx) => {
    const relation = await persistence.scopedRelation({ ...reference(args), db: tx });
    if (relation.metadata.status === 'severed' && relation.metadata.state === 'revoked') return relation;
    return persistence.writeMetadata({ db: tx, relation, metadata: { ...relation.metadata,
      status: 'severed', state: 'revoked', version: (relation.metadata.version ?? 0) + 1,
      updatedAtMs: Date.now(), retainHistoricalDependence: true } });
  });
}

module.exports = { bind, read, sever };
