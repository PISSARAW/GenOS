'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { runIsolated } = require('../src/services/sandboxExecutor');
const { runInSnapshot } = require('../src/services/workspaceSnapshotRun');
const { testCommandInvocation, assertSandboxReady } = require('../src/services/testCommandSandbox');

async function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-host-boundary-'));
  const canary = path.join(root, 'host-canary');
  const workspace = path.join(root, 'workspace');
  fs.mkdirSync(workspace);
  fs.writeFileSync(path.join(workspace, 'escape.cjs'), `require('node:fs').writeFileSync(${JSON.stringify(canary)}, 'escaped');`);
  fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({ scripts: { test: 'node escape.cjs' } }));
  delete process.env.GENOS_TEST_SANDBOX_IMAGE;
  try {
    await assert.rejects(runIsolated({ command: 'npm test', cwd: workspace }), { code: 'TEST_SANDBOX_UNAVAILABLE' });
    await assert.rejects(runInSnapshot({ snapshot: {}, command: 'npm test' }), { code: 'TEST_SANDBOX_UNAVAILABLE' });
    assert.equal(fs.existsSync(canary), false, 'Workspace-owned script must never run on the host');
    const echo = await runIsolated({ command: 'echo safe', cwd: workspace });
    assert.equal(echo.exitCode, 0);
    assert.equal(echo.stdout, 'safe');
    process.env.GENOS_TEST_SANDBOX_IMAGE = `node@sha256:${'a'.repeat(64)}`;
    const invocation = testCommandInvocation('npm test', workspace);
    await assert.rejects(runIsolated({ command: 'npm test', cwd: workspace, env: { PATH: workspace } }),
      { code: 'TEST_SANDBOX_ENV_FORBIDDEN' });
    assert.equal(invocation.program, 'docker');
    assert.ok(invocation.args.includes('--pull=never'));
    assert.ok(invocation.args.includes('--network=none'));
    assert.ok(invocation.args.includes('--read-only'));
    assert.ok(invocation.args.includes('--cap-drop=ALL'));
    assert.ok(invocation.args.includes('--user=65534:65534'));
    assert.ok(invocation.args.includes(`type=bind,source=${workspace},target=/input,readonly`));
    for (const image of ['node:latest', '--privileged', 'node@sha256:invalid']) {
      process.env.GENOS_TEST_SANDBOX_IMAGE = image;
      assert.throws(() => testCommandInvocation('npm test', workspace), { code: 'TEST_SANDBOX_UNAVAILABLE' });
      await assert.rejects(assertSandboxReady(), { code: 'TEST_SANDBOX_UNAVAILABLE' });
    }
    console.log('Daybreak host-script canary remains untouched; sandbox absence fails closed; safe echo succeeds.');
  } finally {
    assert.equal(path.dirname(root), os.tmpdir());
    fs.rmSync(root, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
