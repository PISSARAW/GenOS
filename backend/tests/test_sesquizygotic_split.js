'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const { handle, SESQUIZYGOTIC_REGISTRY } = require('../src/services/mcpBioTools/handlers/sesquizygoticSplit');

async function main() {
  const world = await fixture.create();
  try {
    SESQUIZYGOTIC_REGISTRY.clear();
    const before = await world.db.get('SELECT COUNT(*) AS n FROM agents');
    const result = await handle({ action: 'dispermic_fertilization_and_split', maternal_base: {},
      paternal_vector_a: {}, paternal_vector_b: {} });
    assert.equal(result.success, false);
    assert.equal(result.status, 'unsupported_runtime_operation');
    assert.equal(result.runtime_agent_created, false);
    assert.equal(result.canonical_relations_created, false);
    assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agents')).n, before.n);
    assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agent_relations')).n, 0);
    assert.equal(SESQUIZYGOTIC_REGISTRY.size, 0);
    console.log('Unsupported twin synthesis leaves no fictitious agents or lineage: PASS');
  } finally { await world.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
