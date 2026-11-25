'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { cases } = require('./cases.cjs');
const provider = require('./provider.cjs');
const { judge } = require('./judge.cjs');
const { summary } = require('./metrics.cjs');
const frozen = require('./freeze.cjs');

function write(root, name, value) {
  fs.writeFileSync(path.join(root, name), JSON.stringify(value, null, 2));
}

function modelPin(name) {
  const pins = {
    'qwen2.5-coder:7b': 'dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364',
    'qwen2.5-coder:32b': 'b92d6a0bd47ee79114298de0177bf920c05a706d12633950b3936778492bef41'
  };
  if (!Object.hasOwn(pins, name)) throw Error('Select an explicitly pinned local model');
  return pins[name];
}

async function identity(endpoint, modelName = 'qwen2.5-coder:7b') {
  const digest = modelPin(modelName);
  const response = await fetch(endpoint + '/api/tags', { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error('Cannot list local models');
  const tags = await response.json();
  const selected = tags.models.find(model => model.name === modelName);
  if (!selected || selected.digest !== digest) {
    throw Error('Pinned local model is unavailable');
  }
  return { name: selected.name, digest: selected.digest, size: selected.size };
}

function lean() {
  const executable = process.env.GENOS_LEAN_EXECUTABLE || 'C:/Users/Shadow/.elan/bin/lean.exe';
  const result = spawnSync(executable, ['--version'], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw Error('A real Lean runtime is required');
  return { executable, version: result.stdout.trim() };
}

async function ready(input) {
  const started = performance.now();
  const request = { model: input.protocol.model.name, messages: [], stream: false,
    keep_alive: '5m', options: { num_ctx: input.protocol.contextTokens } };
  const response = await fetch(input.protocol.endpoint + '/api/chat', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    signal: AbortSignal.timeout(input.protocol.timeoutMs) });
  const raw = await response.text();
  const body = provider.parse(raw);
  write(input.root, 'preflight.json', { request, status: response.status, body, raw,
    wallMs: performance.now() - started, scope: 'Shared model loading, before all case trials; excluded from per-arm costs.' });
  if (!response.ok || body?.done !== true) throw Error(`Model cannot be loaded: HTTP ${response.status}: ${body?.error || raw}`);
}

function protocol(model, toolchain) {
  const items = cases().map(item => {
    if (['formal_proof', 'theorem_proving'].includes(item.methodContract?.methodId)) {
      item.methodContract.parameters.toolchainVersion = toolchain.version;
      item.publicInput.parameters.toolchainVersion = toolchain.version;
      item.prompt = require('./cases.cjs').prompt(item);
    }
    return item;
  });
  return { schema: 'genos.workers-direct-paired/v3', createdAt: new Date().toISOString(),
    endpoint: 'http://127.0.0.1:11434', model, toolchain,
    seeds: [17, 29, 43], temperature: 0.2, contextTokens: 8192, outputTokens: 1536,
    timeoutMs: 300000, items, kindCount: new Set(items.map(item => item.workerKind)).size,
    nativeScope: 'Existing native adapters, not a new LLM worker implementation. Native methods consume the common structured task; they bypass inference. Only bounded-code uses the configured LLM. Its runtime wraps the task in its own prompt and budgets.',
    comparisonScope: 'System plus native tools versus a three-line direct prompt. Not a matched-LLM ablation of orchestration. Recovery and real delegation are excluded from comparable aggregates.',
    budgetScope: 'Direct one call capped at 1536 output tokens; native adapter retains its existing budget and retries; actual costs measured, not assumed equal.',
    labelDefinition: 'GenOS adapter executed/failed/unavailable maps to success/failure/unresolved before independent scoring. Direct model explicitly declares the label. No oracle-derived relabeling.',
    seedScope: 'Seeds apply to direct model calls only. Native adapter retains its own sampling policy, captured in the provider request logs.',
    oracleScope: 'Same result oracle for both arms, no receipt requirement for semantic tasks. Actual file restoration/child persistence required for action tasks and assessed separately.',
    priceScope: 'Tokens and end-to-end time; USD/electricity unknown, never reported as zero.' };
}

function environment(input) {
  const secret = () => crypto.randomBytes(32).toString('hex');
  return { ...process.env, GENOS_DISABLE_DOTENV: '1', GENOS_SKIP_BOOT_DB_BACKUP: '1',
    GENOS_LOCAL_MODEL: `ollama://${input.protocol.model.name}`,
    GENOS_COMPLIANCE_TOKENS: String(input.protocol.codeParentTokens || 5000),
    GENOS_OLLAMA_ENDPOINT: input.proxy.endpoint, GENOS_LOCAL_INFERENCE: '1', GENOS_REMOTE_INFERENCE: '0',
    GENOS_LEAN_EXECUTABLE: input.protocol.toolchain.executable,
    GENOS_BENCHMARK_LEAN_VERSION: input.protocol.toolchain.version,
    GENOS_DB_PATH: path.join(input.directory, 'driver.sqlite'),
    GENOS_WORKSPACE_ROOT: path.join(input.directory, 'workspace'),
    GENOS_CAPSULE_ROOT: path.join(input.directory, 'capsules'),
    GENOS_ADMIN_PASSWORD: secret(), GENOS_EPISTEMIC_RECEIPT_SECRET: secret(),
    GENOS_GVX_LEDGER_HMAC_SECRET: secret(), GENOS_COMPLIANCE_LATENCY_MS: '300000',
    GENOS_BIN: path.join(frozen.ROOT, 'target/debug/genos.exe') };
}

async function native(input) {
  write(input.directory, 'input.json', input.item);
  const proxy = await provider.proxy(input);
  const log = fs.openSync(path.join(input.directory, 'process.log'), 'w');
  try {
    const filename = path.join(input.source.destination, 'benchmarks/workers/paired/native.cjs');
    const result = await child({ filename, input, env: environment({ ...input, proxy }), log });
    write(input.directory, 'process.json', result);
    if (result.exitCode !== 0) throw Error(`Native process failed: ${JSON.stringify(result)}`);
    const response = JSON.parse(fs.readFileSync(path.join(input.directory, 'response.json'), 'utf8'));
    response.cost = provider.cost(proxy.calls.map(call => call.usage));
    if (input.item.id === 'bounded-code' && proxy.calls.length === 0) response.cost.complete = false;
    return response;
  } finally {
    fs.closeSync(log);
    await proxy.close();
  }
}

function child(options) {
  return new Promise(resolve => {
    const process = spawn(global.process.execPath, [options.filename, options.input.directory], {
      cwd: options.input.source.destination, env: options.env, windowsHide: true,
      stdio: ['ignore', options.log, options.log] });
    const timer = setTimeout(() => process.kill(), 360000);
    process.once('error', error => { clearTimeout(timer); resolve({ exitCode: null, error: error.message }); });
    process.once('exit', (exitCode, signal) => { clearTimeout(timer); resolve({ exitCode, signal }); });
  });
}

async function execute(input) {
  const started = performance.now();
  let response;
  try { response = await (input.arm === 'genos' ? native(input) : provider.direct(input)); }
  catch (error) { response = { label: 'unresolved', answer: null, error: error.message,
    cost: { complete: false, providerCalls: null, inputTokens: null, outputTokens: null } }; }
  const wallMs = performance.now() - started;
  response.answer = require('./answer.cjs').normalize(require('./cases.cjs').shape(input.item), response.answer);
  const judgment = await judge({ item: input.item, answer: response.answer, evidence: response.evidence });
  const row = { caseId: input.item.id, workerKind: input.item.workerKind, arm: input.arm,
    seed: input.seed, seedAppliedToModel: input.arm === 'direct', serviceComparable: input.item.serviceComparable,
    publicPromptHash: frozen.hash(input.item.prompt), publicPromptAppliedToModel: input.arm === 'direct',
    publicInputHash: frozen.hash(JSON.stringify(input.item.publicInput)),
    label: response.label, answer: response.answer, error: response.error || null,
    cost: response.cost, judgment, wallMs,
    proof: input.arm === 'genos' ? await proof(input.item, response.evidence) : null };
  write(input.directory, 'result.json', row);
  return row;
}

async function proof(item, execution) {
  if (!execution) return { status: 'unavailable' };
  const started = performance.now();
  try { return { status: await require('../campaign.cjs').score(item, execution), wallMs: performance.now() - started }; }
  catch (error) { return { status: 'unavailable', error: error.message, wallMs: performance.now() - started }; }
}

async function run(input) {
  const rows = [];
  const selected = input.protocol.items.filter(item => !input.pilot || ['subset-sum', 'prime-integral', 'bounded-code'].includes(item.id));
  const seeds = input.pilot ? input.protocol.seeds.slice(0, 1) : input.protocol.seeds;
  let pair = 0;
  for (const seed of seeds) {
    for (const item of selected) {
      const order = pair++ % 2 === 0 ? ['genos', 'direct'] : ['direct', 'genos'];
      for (const arm of order) {
        const directory = path.join(input.root, `${item.id}-s${seed}-${arm}`);
        fs.mkdirSync(directory);
        console.log(JSON.stringify({ event: 'start', caseId: item.id, arm, seed, at: new Date().toISOString() }));
        const row = await execute({ ...input, directory, item, arm, seed });
        rows.push(row);
        fs.appendFileSync(path.join(input.root, 'results.jsonl'), JSON.stringify(row) + '\n');
        write(input.root, 'summary.json', summary(rows));
        console.log(JSON.stringify({ event: 'finish', caseId: item.id, arm, seed,
          label: row.label, correct: row.judgment.correct, cost: row.cost, error: row.error }));
      }
    }
  }
  return rows;
}

function selectedProtocol(plan) {
  const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7);
  if (only) {
    plan.items = plan.items.filter(item => item.id === only);
    if (plan.items.length !== 1) throw Error('Unknown selected benchmark case');
    plan.kindCount = 1;
  }
  const tokens = process.argv.find(arg => arg.startsWith('--code-parent-tokens='))?.slice(21);
  if (tokens) {
    plan.codeParentTokens = Number(tokens);
    if (!Number.isSafeInteger(plan.codeParentTokens) || plan.codeParentTokens < 5000 || plan.codeParentTokens > 16000) throw Error('Invalid code parent budget');
    plan.codeEffectiveWorkerTokens = Math.floor(plan.codeParentTokens * 0.6);
  }
  return plan;
}

async function main() {
  const root = path.resolve(process.argv[2] || '');
  if (!process.argv[2] || fs.existsSync(root)) throw Error('Supply a fresh external campaign directory');
  if (root.startsWith(frozen.ROOT + path.sep)) throw Error('Campaign must be outside the repository');
  const toolchain = lean();
  const modelName = process.argv.find(arg => arg.startsWith('--model='))?.slice(8) || 'qwen2.5-coder:7b';
  const model = await identity('http://127.0.0.1:11434', modelName);
  fs.mkdirSync(root, { recursive: true });
  const source = frozen.freeze(root);
  const plan = selectedProtocol(protocol(model, toolchain));
  write(root, 'protocol.json', plan);
  process.env.GENOS_LEAN_EXECUTABLE = toolchain.executable;
  try {
    await ready({ root, protocol: plan });
    const rows = await run({ root, source, protocol: plan, pilot: process.argv.includes('--pilot') });
    frozen.verify(source);
    const latest = await identity(plan.endpoint, plan.model.name);
    if (latest.digest !== plan.model.digest) throw Error('Model identity changed');
    write(root, 'completion.json', { status: 'finished', rows: rows.length,
      sourceDigest: source.digest, sourceVerified: true, modelVerified: true, at: new Date().toISOString() });
  } catch (error) {
    write(root, 'completion.json', { status: 'aborted', error: error.message, at: new Date().toISOString() });
    throw error;
  }
}

if (require.main === module) main().catch(error => { console.error(error.stack); process.exitCode = 1; });

module.exports = { protocol, identity, modelPin, ready, native, execute, run, main };
