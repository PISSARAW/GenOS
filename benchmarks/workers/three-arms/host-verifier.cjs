'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { signed } = require('./gate.cjs');

function execute(input) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(__dirname, 'verifier-child.cjs')], {
      cwd: path.resolve(__dirname, '../../..'), env: { ...process.env, GENOS_DISABLE_DOTENV: '1' },
      windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    const timer = setTimeout(() => child.kill(), input.timeoutMs);
    child.once('error', error => { clearTimeout(timer); resolve({ exitCode: null, error: error.message, stdout, stderr }); });
    child.once('exit', exitCode => { clearTimeout(timer); resolve({ exitCode, stdout, stderr }); });
    child.stdin.end(JSON.stringify(input.request));
  });
}

async function verify(input) {
  const started = performance.now();
  const request = { item: input.item, answer: input.answer, nonce: input.options.nonce,
    workspace: input.workspace, toolchain: input.toolchain };
  const execution = await execute({ request, timeoutMs: input.timeoutMs });
  let result;
  try { result = JSON.parse(execution.stdout); } catch { result = { verified: null, reason: 'Verifier process produced no valid result' }; }
  const bound = result.nonce === request.nonce && result.caseId === input.item.id
    && result.candidateDigest === digest(input.answer) && execution.exitCode === 0;
  const payload = { runId: input.options.runId, nonce: request.nonce,
    taskDigest: input.options.taskDigest,
    expiresAt: input.options.deadline,
    candidateDigest: digest(input.answer), verifierDigest: input.options.verifierDigest,
    processExitCode: execution.exitCode, verified: bound ? result.verified : null,
    resultDigest: digest(result), at: new Date().toISOString() };
  const witness = signed(payload, input.privateKey);
  const wallMs = performance.now() - started;
  const record = { request, execution, result, witness, wallMs };
  fs.writeFileSync(path.join(input.directory, `verification-${input.number}.json`), JSON.stringify(record, null, 2));
  return { ...result, verified: payload.verified, witness, wallMs };
}

module.exports = { verify, execute };
