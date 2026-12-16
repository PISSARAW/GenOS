'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

async function child(mode) {
  const { handleRuntimeClose } = require('../bin/agent-runtime-close.cjs');
  setTimeout(() => process.stdout.write('PENDING_IO_DRAINED\n'), 40);
  await handleRuntimeClose({ code: 0, signal: null, db: null, hasAgentInDb: false,
    budgetStopped: mode === 'budget' ? { dimension: 'tokens', observed: 2, limit: 1 } : null,
    requiredTools: new Set(['required-tool']), observedTools: new Set(),
    pendingConscienceOp: Promise.resolve(), mission: { agentId: 'shutdown-probe' },
    emit: event => process.stdout.write(JSON.stringify(event) + '\n'), cleanup: () => {} });
}

if (process.argv[2]) child(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
else {
  for (const mode of ['missing-tool', 'budget']) {
    const result = spawnSync(process.execPath, [__filename, mode], { encoding: 'utf8', timeout: 10000,
      env: { ...process.env, GENOS_DISABLE_DOTENV: '1', NODE_ENV: 'test' } });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /PENDING_IO_DRAINED/);
    assert.doesNotMatch(result.stdout, /AGENT_COMPLETED/);
    assert.doesNotMatch(result.stderr, /UV_HANDLE_CLOSING/);
  }
  console.log('Runtime refusal preserves exit status and drains pending native I/O without forced exit: PASS');
}
