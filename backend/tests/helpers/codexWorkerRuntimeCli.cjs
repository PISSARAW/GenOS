'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const fixture = require('./codexWorkerContractFixture.cjs');
let input = '';
const emit = value => process.stdout.write(JSON.stringify(value) + '\n');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  if (!input.includes('Codex worker execution contract')) throw new Error('Missing execution instructions.');
  const index = process.argv.indexOf('--sandbox');
  if (process.argv[index + 1] !== 'read-only') throw new Error('Missing read-only sandbox.');
  if (!fs.existsSync(process.env.GENOS_CODEX_WORKER_POLICY)) throw new Error('Missing pre-tool policy.');
  if (!process.argv.includes('mcp_servers.genos.required=true')) throw new Error('MCP readiness is optional.');
  if (!process.argv.includes('features.code_mode.direct_only_tool_namespaces=["mcp__genos"]')) throw new Error('GenOS tools are hidden behind deferred discovery.');
  emit({ type: 'turn.started' });
  if (process.env.GENOS_CONTRACT_TEST === 'turns') {
    emit({ type: 'turn.started' });
    return;
  }
  if (process.env.GENOS_CONTRACT_TEST === 'hook') {
    const result = spawnSync(process.execPath, [require.resolve('../../bin/genos-pre-tool-policy.cjs')], {
      input: JSON.stringify({ tool_name: 'exec_command', tool_input: { cmd: 'node --version' } }),
      encoding: 'utf8', env: process.env
    });
    if (JSON.parse(result.stdout).hookSpecificOutput.permissionDecision !== 'deny') throw new Error('Scout command was allowed.');
  }
  const kind = process.env.GENOS_CONTRACT_TEST_KIND;
  const report = fixture.report(kind);
  if (process.env.GENOS_CONTRACT_TEST === 'invented') report.claims[0].evidence = ['invented://receipt'];
  emit({ type: 'item.completed', item: { id: 'report', type: 'agent_message', text: JSON.stringify(report) } });
  emit({ type: 'turn.completed', usage: { input_tokens: 100, output_tokens: 30, cached_input_tokens: 0 } });
});
