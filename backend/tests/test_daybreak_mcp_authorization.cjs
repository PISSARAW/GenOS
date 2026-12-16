'use strict';

const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const grpc = require('@grpc/grpc-js');

async function main() {
  const { createToolCallHandler } = await import(pathToFileURL(path.resolve(__dirname, '../../mcp/toolCallHandler.js')));
  let orchestrations = 0;
  let cliCalls = 0;
  const handler = createToolCallHandler({
    runOrchestrator: async (request) => { orchestrations++; assert.equal(request.action, 'change_organization'); return '{"success":true}'; },
    runGenosCli: async () => { cliCalls++; return '{"success":true}'; },
    executeStrategyTool: async () => { throw new Error('Unexpected primitive'); }
  });
  process.env.GENOS_MCP_LEASE = 'genos_change_organization';
  const invoke = (name, args) => handler({ params: { name, arguments: args } });
  const overridden = await invoke('genos_change_organization', { organization: 'test', action: 'orchestrate' });
  assert.equal(overridden.isError, true);
  assert.equal(orchestrations, 0, 'Unleased action must never reach the bridge');
  assert.notEqual((await invoke('genos_change_organization', { organization: 'test' })).isError, true);
  assert.equal(orchestrations, 1);

  process.env.GENOS_MCP_LEASE = 'genos_biomimicry';
  const input = { feature: 'electric_organ', action: 'voltage', params: { cell_count: 2 } };
  assert.equal((await invoke('genos_biomimicry', input)).isError, true);
  assert.equal(cliCalls, 0, 'Top-level biological lease must not grant subcapabilities');
  process.env.GENOS_MCP_LEASE += ',genos_biomimicry::electrocyte::voltage';
  assert.notEqual((await invoke('genos_biomimicry', input)).isError, true);
  assert.equal(cliCalls, 1);
  process.env.GENOS_MCP_DISABLED_TOOLS = 'genos_biomimicry::electrocyte::voltage';
  assert.equal((await invoke('genos_biomimicry', input)).isError, true);
  delete process.env.GENOS_MCP_DISABLED_TOOLS;
  assert.equal((await invoke('genos_biomimicry', { ...input, params: { action: 'discharge' } })).isError, true);
  assert.equal(cliCalls, 1);

  const executor = require('../src/services/mcpExecutor');
  let effects = 0;
  executor.callTool = async () => { effects++; return { success: true }; };
  process.env.GENOS_GRPC_SHARED_SECRET = 'test-secret';
  const service = require('../src/grpc_services/grpcAuth').guardService(require('../src/grpc_services/mcpService'));
  for (const name of ['genos_inspect', 'genos_computer_use', 'genos_execute_primitive']) {
    await new Promise((resolve, reject) => service.CallTool({
      metadata: { get: (key) => key === 'x-genos-grpc-key' ? ['test-secret'] : [] },
      request: { tool_name: name, arguments_json: '{"agentId":"forged"}' }
    }, (error, value) => {
      try { assert.equal(error.code, grpc.status.PERMISSION_DENIED); assert.equal(value, undefined); resolve(); }
      catch (failure) { reject(failure); }
    }));
  }
  assert.equal(effects, 0, 'Shared gRPC secret must never dispatch host MCP effects');
  console.log('Daybreak MCP action binding, biological subleases and shared-secret denial passed.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
