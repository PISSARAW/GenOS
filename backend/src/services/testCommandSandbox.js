'use strict';

const crypto = require('node:crypto');
const path = require('node:path');
const { spawn } = require('node:child_process');

function sandboxUnavailable(message) {
  return Object.assign(new Error(message), { code: 'TEST_SANDBOX_UNAVAILABLE' });
}

function pinnedImage() {
  const image = String(process.env.GENOS_TEST_SANDBOX_IMAGE || '');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._/:\-]*@sha256:[a-f0-9]{64}$/.test(image)) {
    throw sandboxUnavailable('Code execution requires GENOS_TEST_SANDBOX_IMAGE pinned by sha256; host execution is disabled.');
  }
  return image;
}

async function assertSandboxReady() {
  const image = pinnedImage();
  const run = require('node:util').promisify(require('node:child_process').execFile);
  const env = { ...require('./sandboxExecutor').buildIsolatedEnv(), ...dockerLauncherEnv() };
  const options = { timeout: 10000, windowsHide: true, env };
  try {
    const info = await run('docker', ['info', '--format', '{{.OSType}}'], options);
    if (info.stdout.trim() !== 'linux') throw sandboxUnavailable('A Linux engine is required.');
  } catch {
    throw Object.assign(new Error('Linux Docker engine unavailable.'), { code: 'TEST_SANDBOX_ENGINE_UNAVAILABLE' });
  }
  try {
    const local = await run('docker', ['image', 'inspect', '--format', '{{.Id}}', image], options);
    if (!/^sha256:[a-f0-9]{64}$/.test(local.stdout.trim())) throw sandboxUnavailable('Invalid local image.');
  } catch {
    throw Object.assign(new Error('Pinned sandbox image unavailable locally.'), { code: 'TEST_SANDBOX_IMAGE_UNAVAILABLE' });
  }
}

function dockerLauncherEnv() {
  const keys = ['HOME', 'USERPROFILE', 'DOCKER_CONFIG', 'DOCKER_CONTEXT',
    'DOCKER_HOST', 'DOCKER_TLS_VERIFY', 'DOCKER_CERT_PATH'];
  return Object.fromEntries(keys.filter((key) => process.env[key] !== undefined)
    .map((key) => [key, process.env[key]]));
}

function removeContainer(name) {
  return new Promise((resolve) => {
    const child = spawn('docker', ['rm', '--force', name], { stdio: 'ignore', windowsHide: true });
    const timer = setTimeout(() => { child.kill(); resolve(); }, 5000);
    child.once('error', () => { clearTimeout(timer); resolve(); });
    child.once('close', () => { clearTimeout(timer); resolve(); });
  });
}

// Package managers, compilers and test scripts execute workspace-owned code.
// Only the fixed echo implementation is safe to run directly on the host.
function testCommandInvocation(command, cwd) {
  const [program, ...args] = command.split(/\s+/);
  if (program === 'echo') return { program: process.execPath,
    args: ['-e', 'process.stdout.write(process.argv.slice(1).join(" "))', ...args], cleanup: async () => {} };
  const image = pinnedImage();
  const source = path.resolve(cwd);
  if (/[\r\n,]/.test(source)) throw sandboxUnavailable('Snapshot path cannot be safely mounted.');
  const name = `genos-test-${crypto.randomUUID()}`;
  return {
    program: 'docker',
    launcherEnv: dockerLauncherEnv(),
    args: ['run', '--rm', '--pull=never', '--name', name, '--network=none', '--read-only',
      '--cap-drop=ALL', '--security-opt=no-new-privileges', '--pids-limit=128',
      '--memory=512m', '--memory-swap=512m', '--cpus=1', '--user=65534:65534',
      '--mount', `type=bind,source=${source},target=/input,readonly`,
      '--tmpfs', '/tmp:rw,noexec,nosuid,size=64m',
      '--tmpfs', '/workspace:rw,exec,nosuid,size=256m,mode=1777',
      '--workdir=/workspace', '--env=CI=1', '--env=GENOS_ISOLATED_RUNNER=1',
      '--entrypoint=/bin/sh', image, '-c', 'cp -R /input/. /workspace/ && exec "$@"', 'sh', program, ...args],
    cleanup: () => removeContainer(name)
  };
}

module.exports = { testCommandInvocation, assertSandboxReady };
