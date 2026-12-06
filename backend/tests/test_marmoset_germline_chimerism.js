'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const { handle, MARMOSET_REGISTRY } = require('../src/services/mcpBioTools/handlers/marmosetGermlineChimerism');

async function main() {
  const world = await fixture.create();
  try {
    MARMOSET_REGISTRY.clear();
    const args = { action: 'exchange_germline_payload', donor_twin_id: 'a', proxy_twin_id: 'b',
      organization_id: world.scope.organizationId, project_id: world.scope.projectId,
      germline_payload: { discovered_heuristics: ['method'] } };
    const exchange = await handle(args);
    assert.equal(exchange.success, true);
    assert.equal(exchange.execution_scope, 'metadata_simulation');
    assert.equal(exchange.payload_transferred_to_runtime, false);
    const before = await world.db.get('SELECT COUNT(*) AS n FROM agents');
    const result = await handle({ action: 'spawn_proxy_descendant', exchange_id: exchange.exchange_id });
    assert.equal(result.success, false);
    assert.equal(result.status, 'unsupported_runtime_operation');
    assert.equal(result.runtime_agent_created, false);
    assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agents')).n, before.n);
    assert.equal((await world.db.get("SELECT COUNT(*) AS n FROM agent_relations WHERE relation_type='parent'")).n, 0);
    assert.equal(MARMOSET_REGISTRY.get(exchange.exchange_id).descendants.length, 0);
    console.log('Marmoset metadata exchange and truthful refusal of runtime reproduction: PASS');
  } finally { await world.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
