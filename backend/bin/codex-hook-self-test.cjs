'use strict';

const { spawn } = require('node:child_process');

async function assertDenial(hook, input) {
  const windows = process.platform === 'win32';
  const shell = windows ? 'powershell.exe' : '/bin/sh';
  const args = windows ? ['-NoProfile', '-NonInteractive', '-Command', hook.command] : ['-c', hook.command];
  const child = spawn(shell, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, GENOS_CODEX_WORKER_POLICY: input.policyPath,
      GENOS_ALLOWED_COMMANDS_JSON: '[]', GENOS_ALLOW_FILE_EDITS: 'false' } });
  let stdout = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', () => {});
  const timer = setTimeout(() => child.kill(), 5000);
  let status;
  try {
    status = await new Promise((resolve, reject) => {
      child.on('error', reject); child.stdin.on('error', reject);
      child.on('close', resolve);
      child.stdin.end(JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash',
        tool_input: { command: 'GENOS_POLICY_SELF_TEST_DENIED' } }));
    });
  } finally { clearTimeout(timer); }
  let decision;
  try { decision = JSON.parse(stdout).hookSpecificOutput?.permissionDecision; } catch (_) {}
  if (status !== 0 || decision !== 'deny') {
    throw Object.assign(new Error('GenOS worker hook failed its shell-level denial self-test.'), {
      code: 'CODEX_WORKER_HOOK_SELF_TEST_FAILED' });
  }
}

module.exports = { assertDenial };
