'use strict';

const fs = require('node:fs');
const enforcement = require('../src/services/agents/workerContractEnforcement');

function authorize(input) {
  const filename = process.env.GENOS_CODEX_WORKER_POLICY;
  if (!filename) return;
  const contract = JSON.parse(fs.readFileSync(filename, 'utf8'));
  authorizeNative(contract, input);
  const name = String(input.tool_name || '').split('.').pop().split('__').pop();
  if (!name.startsWith('genos_')) return;
  const args = input.tool_input || {};
  assertLease(contract, name);
  enforcement.assertWorkerToolAllowed(contract, name, args);
  const dimension = { genos_worker_publish: 'maxMessages', genos_change_strategy: 'maxStrategyChanges' }[name];
  if (!dimension) return;
  if (name === 'genos_change_strategy') {
    const allowed = contract.mission.allowedStrategies || ['controlled_probe', 'bounded_search', 'causal_bisection'];
    if (!allowed.includes(args.strategy)) throw new Error('Unassigned worker strategy.');
  }
  reserve({ filename, dimension, maximum: contract.limits[dimension] });
}

function assertLease(contract, name) {
  if (Array.isArray(contract.runtimeToolLease) && !contract.runtimeToolLease.includes(name)) {
    throw new Error('Tool is outside the worker lease.');
  }
}

function authorizeNative(contract, input) {
  if (contract.inferenceOnly === true) throw new Error('Text-only Codex inference has no tool authority.');
  const tool = String(input.tool_name || '').split('.').pop();
  if (tool === 'spawn_agent') throw new Error('Use bounded GenOS delegation instead of native agent creation.');
  if (tool === 'apply_patch' && !contract.authority.write) throw new Error('Worker has no write authority.');
  const shell = ['Bash', 'exec_command', 'shell_command', 'shell'].includes(tool);
  if (shell && !contract.authority.execute) throw new Error('Worker has no command execution authority.');
}

function reserve(input) {
  if (!Number.isFinite(input.maximum)) return;
  const lock = `${input.filename}.lock`;
  const fd = fs.openSync(lock, 'wx');
  try {
    const filename = `${input.filename}.counts`;
    const counts = fs.existsSync(filename) ? JSON.parse(fs.readFileSync(filename, 'utf8')) : {};
    const count = counts[input.dimension] || 0;
    if (!Number.isSafeInteger(count) || count < 0 || count >= input.maximum) throw new Error(`Worker ${input.dimension} limit exhausted.`);
    counts[input.dimension] = count + 1;
    fs.writeFileSync(filename, JSON.stringify(counts));
  } finally {
    fs.closeSync(fd);
    fs.unlinkSync(lock);
  }
}

module.exports = { authorize, authorizeNative };
