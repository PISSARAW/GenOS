'use strict';

const { spawnSync } = require('node:child_process');
for (const filename of ['test_codex_runtime_shutdown.cjs', 'test_codex_budget_scope_omission.cjs',
  'test_worker_recovery_allocation.cjs', 'test_worker_local_strategy.cjs',
  'test_codex_worker_hook_trust.cjs', 'test_agent_execution_policy.js', 'test_codex_worker_contract.cjs',
  'test_codex_worker_runtime_guards.cjs']) {
  const result = spawnSync(process.execPath, [require.resolve(`./${filename}`)], { stdio: 'inherit' });
  if (result.status !== 0) { process.exitCode = 1; break; }
}
