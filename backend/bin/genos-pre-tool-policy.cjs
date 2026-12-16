#!/usr/bin/env node
/** Synchronous Codex PreToolUse policy for isolated GenOS runtimes. */
const { normalizeSandboxCommand, normalizeAllowedCommands } = require('../src/services/sandboxCommandPolicy');
let raw = '';
function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason
    }
  }));
}

function getAllowedCommands() {
  try {
    const parsed = JSON.parse(process.env.GENOS_ALLOWED_COMMANDS_JSON || '[]');
    return normalizeAllowedCommands(parsed) || [];
  } catch {
    return [];
  }
}

function isBashAllowed(tool, command, allowedCommands) {
  return !['Bash', 'exec_command', 'shell_command', 'shell'].includes(tool) || allowedCommands.includes(command);
}

function isPatchAllowed(tool) {
  return tool !== 'apply_patch' || /^(1|true)$/i.test(String(process.env.GENOS_ALLOW_FILE_EDITS || ''));
}

function parseInput(source) {
  const input = JSON.parse(source);
  if (!input || typeof input !== 'object') throw new Error('Invalid GenOS policy hook input.');
  if (typeof input.tool_name !== 'string' || !input.tool_name.trim()) throw new Error('Missing policy tool name.');
  return input;
}

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  let input;
  try { input = parseInput(raw); require('./codex-worker-tool-policy.cjs').authorize(input); }
  catch (error) { deny(`Worker contract denied tool: ${error.message}`); return; }

  const tool = String(input.tool_name || '').split('.').pop();
  const command = normalizeSandboxCommand(input.tool_input?.command || input.tool_input?.cmd || '');
  const allowedCommands = getAllowedCommands();

  if (!isBashAllowed(tool, command, allowedCommands)) {
    deny(`Command is outside the GenOS execution policy: ${command || '<empty>'}`);
    return;
  }
  if (!isPatchAllowed(tool)) {
    deny('File edits are not authorized by the GenOS execution policy.');
  }
});
