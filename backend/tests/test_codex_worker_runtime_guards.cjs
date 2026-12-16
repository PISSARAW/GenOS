'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { decodeEvents } = require('../src/services/runtimeProtocol');
const fixture = require('./helpers/codexWorkerContractFixture.cjs');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-codex-guards-'));

function run(kind, scenario) {
  const state = fixture.state(kind);
  const mission = { ...state.mission, executionMode: 'worker', prompt: 'Inspect the assigned input.',
    executionPolicyJson: JSON.stringify({ allowedCommands: ['node --version'], allowFileEdits: false }),
    toolLeaseJson: '[]', executionBudgetJson: JSON.stringify({ tokens: 100000, events: 100, latencyMs: 20000 }) };
  const result = spawnSync(process.execPath, ['--require', require.resolve('./helpers/codexWorkerRuntimePreload.cjs'),
    require.resolve('../bin/genos-agent-runtime.cjs')], {
    input: Buffer.from(JSON.stringify(mission)), timeout: 30000,
    env: { ...process.env, CODEX_EXECUTABLE: require.resolve('./helpers/codexWorkerRuntimeCli.cjs'),
      GENOS_CONTRACT_TEST: scenario, GENOS_CONTRACT_TEST_KIND: kind, GENOS_WORKSPACE_ROOT: root,
      CODEX_HOME: root, GENOS_RUNNER_LOG_DIR: root, GENOS_PERSISTENT_CODEX_HOME: '',
      GENOS_DB_PATH: path.join(root, 'unused.db') }
  });
  const events = [];
  assert.equal(decodeEvents(result.stdout, event => events.push(event)).length, 0);
  return { ...result, events };
}

try {
  const valid = run('adaptive_worker', 'valid');
  assert.equal(valid.status, 0, String(valid.stderr));
  assert(valid.events.some(event => event.eventType === 'EVIDENCE_REPORT'));
  const hook = run('scout_cell', 'hook');
  assert.equal(hook.status, 0, String(hook.stderr));
  for (const [kind, scenario] of [['scout_cell', 'turns'], ['adaptive_worker', 'invented'], ['recovery_worker', 'valid']]) {
    const result = run(kind, scenario);
    assert.equal(result.status, 1, String(result.stderr));
    assert(result.events.some(event => event.action === 'WORKER_CONTRACT_GUARD'), JSON.stringify(result.events));
    assert(!result.events.some(event => event.eventType === 'AGENT_COMPLETED'));
    assert(!result.events.some(event => event.eventType === 'EVIDENCE_REPORT'));
  }
} finally { fs.rmSync(root, { recursive: true, force: true }); }

async function verifyBootstrap() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-codex-bootstrap-'));
  try {
    const state = fixture.state('liaison_worker');
    state.codexWorker.contract.limits.maxMessages = 1;
    let calls = 0;
    const publish = require('../bin/codex-worker-bootstrap.cjs').wrap(state, async () => {
      calls += 1;
      return { structuredContent: { success: true, evidence: ['receipt://bootstrap'] } };
    });
    const request = { name: 'genos_worker_publish', arguments: {} };
    await publish(request);
    await assert.rejects(() => publish(request), /messages limit/);
    assert.equal(calls, 1, 'bootstrap guard must deny before executing the excess call');
    assert(state.codexWorker.references.has('receipt://bootstrap'));
    const file = require('../bin/codex-worker-contract.cjs').writePolicy(state, directory);
    assert.equal(JSON.parse(fs.readFileSync(`${file}.counts`, 'utf8')).maxMessages, 2);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
}

verifyBootstrap().then(() => {
  console.log('Codex bridge subprocess guards, bootstrap quotas and sandbox launch: PASS (CLI and preflight fixtures).');
}).catch(error => { console.error(error); process.exitCode = 1; });
