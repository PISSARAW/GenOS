'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const { handleConjoinedTwinBind } = require('../src/services/mcpBioTools/handlers/conjoinedTwinBind');
const { executeBioTool } = require('../src/services/mcpBioTools');

async function main() {
  const world = await fixture.create();
  try {
    delete process.env.GENOS_MCP_LEASE;
    const args = { action: 'bind_conjoined_twins', pair_id: 'self-contained-twins', twin_a: 'a', twin_b: 'b',
      shared_tokens: 60000, organization_id: world.scope.organizationId, project_id: world.scope.projectId };
    const denied = await executeBioTool('genos_biomimicry_conjoined_twin_bind', args);
    assert.equal(denied.code, 'MCP_TOOL_LEASE_DENIED');
    const bound = await handleConjoinedTwinBind(args);
    assert.equal(bound.success, true);
    assert.equal(bound.execution_scope, 'metadata_simulation');
    assert.equal(bound.runtime_coupling_applied, false);
    const transfer = await handleConjoinedTwinBind({ ...args, action: 'transfuse_shared_resource', recipient: 'b', amount: 5000 });
    assert.equal(transfer.remaining_shared_pool, 55000);
    assert.equal(transfer.runtime_recipient_credited, false);
    const retry = await handleConjoinedTwinBind(args);
    assert.equal(retry.shared_token_pool, 55000, 'binding replay cannot replenish the simulated ledger');
    const invalid = await handleConjoinedTwinBind({ ...args, action: 'transfuse_shared_resource', amount: -1 });
    assert.equal(invalid.success, false);
    console.log('Twin lease refusal, persisted binding and explicit simulated ledger: PASS');
  } finally { await world.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
