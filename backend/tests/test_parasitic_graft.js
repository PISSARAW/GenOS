'use strict';
const assert = require('node:assert/strict');
const { handleParasiticGraft } = require('../src/services/mcpBioTools/handlers/parasiticGraft');
const { executeBioTool } = require('../src/services/mcpBioTools');

async function main() {
  delete process.env.GENOS_MCP_LEASE;
  const args = { action: 'graft_arrested_twin', graft_id: 'graft-test', autosite_id: 'a',
    arrested_twin_id: 'b', harvested_residual_tokens: 15000,
    limbs: [{ limbName: 'analyzer', capability: 'analysis' }] };
  assert.equal((await executeBioTool('genos_biomimicry_parasitic_graft', args)).code, 'MCP_TOOL_LEASE_DENIED');
  const recorded = handleParasiticGraft(args);
  assert.equal(recorded.success, true);
  assert.equal(recorded.status, 'graft_metadata_recorded');
  assert.equal(recorded.execution_scope, 'metadata_simulation');
  assert.equal(recorded.runtime_graft_applied, false);
  assert.equal(recorded.harvested_tokens, null);
  const invoked = handleParasiticGraft({ ...args, action: 'invoke_parasitic_limb', limb_name: 'analyzer' });
  assert.equal(invoked.success, false);
  assert.equal(invoked.status, 'unsupported_runtime_operation');
  assert.equal(invoked.runtime_limb_invoked, false);
  assert.equal(invoked.overhead_tokens_consumed, null);
  assert.equal(invoked.result, null);
  console.log('Graft lease refusal, metadata simulation and truthful unsupported invocation: PASS');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
