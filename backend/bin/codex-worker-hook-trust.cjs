'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');

function failure(message) {
  return Object.assign(new Error(message), { code: 'CODEX_WORKER_HOOK_UNTRUSTED' });
}

function normalize(filename) {
  const value = path.normalize(filename);
  return process.platform === 'win32' ? value.toLowerCase() : value;
}

function selectHook(response, home) {
  const expected = normalize(path.join(home, 'hooks.json'));
  const hooks = (response?.data || []).flatMap(entry => entry.hooks || []);
  const selected = hooks.filter(hook => normalize(hook.sourcePath || '') === expected);
  if (selected.length !== 1) throw failure('Exactly one GenOS worker policy hook must be discovered.');
  const hook = selected[0];
  if (!hook.enabled || hook.eventName !== 'preToolUse' || hook.trustStatus !== 'trusted') {
    throw failure('Review and trust the exact GenOS worker policy hook in the persistent Codex home.');
  }
  const command = require('./codex-hook-command.cjs').command();
  if (hook.matcher !== '.*' || hook.command !== command) {
    throw failure('Unexpected GenOS worker hook definition.');
  }
  return hook;
}

function connect(launch, input) {
  const child = spawn(launch.command, [...launch.args, 'app-server', '--stdio'], {
    cwd: input.workspace, env: { ...process.env, CODEX_HOME: input.home },
    stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false
  });
  const pending = new Map();
  let buffer = '', sequence = 0, closed = false, closing = null;
  child.stderr.on('data', () => {});
  const rejectAll = error => { for (const item of pending.values()) item.reject(error); pending.clear(); };
  child.on('error', rejectAll);
  child.stdin.on('error', rejectAll);
  child.on('exit', () => rejectAll(failure('Codex hook inventory process exited before responding.')));
  child.on('close', () => { closed = true; });
  child.stdout.on('data', chunk => {
    buffer += chunk;
    if (buffer.length > 1024 * 1024) { rejectAll(failure('Codex hook inventory response is too large.')); child.kill(); return; }
    const lines = buffer.split('\n'); buffer = lines.pop();
    for (const line of lines) resolveLine(pending, line);
  });
  return {
    child,
    request(method, params) {
      return new Promise((resolve, reject) => {
        const id = ++sequence; pending.set(id, { resolve, reject });
        child.stdin.write(JSON.stringify({ id, method, params }) + '\n');
      });
    },
    close() {
      if (closed) return Promise.resolve();
      if (closing) return closing;
      closing = new Promise(resolve => {
        const timer = setTimeout(() => child.kill(), 2000);
        child.once('close', () => { clearTimeout(timer); resolve(); });
        child.stdin.end(); rejectAll(failure('Codex hook inventory closed.'));
      });
      return closing;
    }
  };
}

function resolveLine(pending, line) {
  let message;
  try { message = JSON.parse(line); } catch (_) { return; }
  const item = pending.get(message.id);
  if (!item) return;
  pending.delete(message.id);
  if (message.error) item.reject(failure(`Codex hook inventory: ${message.error.message}`));
  else item.resolve(message.result);
}

async function assertTrusted(launch, input) {
  if (!input.worker) return null;
  const connection = connect(launch, input);
  const timer = setTimeout(() => connection.close(), 15000);
  try {
    await connection.request('initialize', { clientInfo: { name: 'genos-hook-preflight', version: '1' },
      capabilities: { experimentalApi: true } });
    connection.child.stdin.write(JSON.stringify({ method: 'initialized', params: {} }) + '\n');
    const response = await connection.request('hooks/list', { cwds: [input.workspace] });
    const hook = selectHook(response, input.home);
    await require('./codex-hook-self-test.cjs').assertDenial(hook, input);
    input.emit?.({ eventType: 'AGENT_STEP', action: 'CODEX_HOOK_TRUST_VERIFIED',
      detail: 'Codex discovered the reviewed GenOS worker hook.', payload: {
        key: hook.key, currentHash: hook.currentHash, trustStatus: hook.trustStatus } });
    return hook;
  } finally { clearTimeout(timer); await connection.close(); }
}

module.exports = { assertTrusted, selectHook };
