'use strict';

const { spawn } = require('node:child_process');
const { terminateChild } = require('../processTermination');
const budget = require('../experimentalBudgetContract');
const { fail } = require('./qualityContract');

function observe(state, event) {
  if (event.type === 'turn.started') state.started++;
  if (['error', 'turn.failed'].includes(event.type)) throw fail('GQEL_CODEX_FAILED',
    `Codex reported a failed inference turn: ${event.error?.message || event.message || event.type}`);
  if (event.type === 'item.started' || event.type === 'item.completed') inspectItem(state, event);
  if (event.type !== 'turn.completed') return;
  const usage = budget.usageOf(event.usage);
  if (!usage || state.completed++) throw fail('GQEL_USAGE_UNVERIFIED', 'Exactly one measured Codex turn is required.');
  state.usage = usage;
  if (usage.tokens > state.limit) throw fail('GQEL_TOKEN_BUDGET', 'Codex inference exceeded its reserved token ceiling.');
  if (usage.outputTokens > state.outputLimit) throw fail('GQEL_TOKEN_BUDGET', 'Codex inference exceeded its output token ceiling.');
}

function inspectItem(state, event) {
  const item = event.item;
  if (item?.type === 'error') return;
  if (!['agent_message', 'reasoning'].includes(item?.type)) {
    throw fail('GQEL_CODEX_TOOL_FORBIDDEN', `Text-only Codex inference emitted a tool or unsupported item: ${item?.type || 'missing type'}.`);
  }
  if (event.type === 'item.completed' && item.type === 'agent_message') state.messages.push(item.text);
}

function read(state, chunk) {
  state.buffer += chunk;
  state.bytes += Buffer.byteLength(chunk);
  if (state.bytes > 4 * 1024 * 1024) throw fail('GQEL_CODEX_OUTPUT_LIMIT', 'Codex inference output exceeded its transport limit.');
  const lines = state.buffer.split('\n'); state.buffer = lines.pop();
  for (const line of lines) if (line.trim()) observe(state, JSON.parse(line));
}

async function run(input) {
  if (input.signal?.aborted) throw fail('GQEL_CANCELLED', 'Codex inference was cancelled before launch.');
  const child = spawn(input.command, input.args, { cwd: input.workspace, env: input.env,
    shell: false, windowsHide: true, detached: process.platform !== 'win32', stdio: ['pipe', 'pipe', 'pipe'] });
  const state = { buffer: '', stderr: '', bytes: 0, messages: [], started: 0, completed: 0,
    limit: input.limit, outputLimit: input.maxOutputTokens ?? input.limit };
  const stop = error => { state.error ||= error; terminateChild(child, process.platform !== 'win32'); };
  const abort = () => stop(fail('GQEL_CANCELLED', 'Codex inference was cancelled.'));
  const timer = setTimeout(() => stop(fail('GQEL_TIME_BUDGET', 'Codex inference deadline expired.')), input.timeoutMs);
  input.signal?.addEventListener('abort', abort, { once: true });
  if (input.signal?.aborted) abort();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => { try { read(state, chunk); } catch (error) { stop(error); } });
  child.stderr.on('data', chunk => { state.stderr = (state.stderr + chunk).slice(-4096); });
  child.stdin.on('error', error => stop(error));
  try {
    const code = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('spawn', () => Promise.resolve(input.onStarted()).then(() => child.stdin.end(input.prompt)).catch(stop));
      child.once('close', resolve);
    });
    flush(state);
    if (state.usage) await input.onUsage(state.usage);
    return completedResult(state, code);
  } finally { clearTimeout(timer); input.signal?.removeEventListener('abort', abort); }
}

function flush(state) {
  if (!state.buffer.trim()) return;
  try { observe(state, JSON.parse(state.buffer)); } catch (error) { state.error ||= error; }
}

function completedResult(state, code) {
  if (state.error) throw state.error;
  if (code !== 0 || state.started !== 1 || state.completed !== 1 || state.messages.length !== 1) {
    throw fail('GQEL_COMPLETION_UNVERIFIED',
      `Codex did not complete one text-only inference with measured usage (exit ${code}). ${state.stderr}`);
  }
  return { text: JSON.parse(state.messages[0]).content, usage: state.usage };
}

module.exports = { run, observe };
