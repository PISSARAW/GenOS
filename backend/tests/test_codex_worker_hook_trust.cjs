'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { selectHook } = require('../bin/codex-worker-hook-trust.cjs');
const config = require('../bin/codex-reviewed-hook-config.cjs');
const home = path.resolve(__dirname, '.tmp-hook-review');
const filename = path.join(home, 'hooks.json');
const hook = { enabled: true, sourcePath: filename, eventName: 'preToolUse', trustStatus: 'trusted',
  matcher: '.*', command: require('../bin/codex-hook-command.cjs').command() };
const response = value => ({ data: [{ hooks: [value] }] });
assert.equal(selectHook(response(hook), home), hook);
for (const trustStatus of ['untrusted', 'modified']) {
  assert.throws(() => selectHook(response({ ...hook, trustStatus }), home), { code: 'CODEX_WORKER_HOOK_UNTRUSTED' });
}
assert.throws(() => selectHook(response({ ...hook, enabled: false }), home));
assert.throws(() => selectHook(response({ ...hook, command: 'other genos-pre-tool-policy.cjs' }), home));
assert.throws(() => selectHook({ data: [] }, home));
const key = filename + ':pre_tool_use:0:0';
const text = `[features]\nhooks = true\n[hooks.state.'${key}']\ntrusted_hash = "sha256:${'a'.repeat(64)}"\n`;
assert(config.isReviewedHookState(path.join(home, 'config.toml'), text));
assert(!config.isReviewedHookState(path.join(home, 'config.toml'), text.replace(key, key + ':foreign')));
assert(!config.isReviewedHookState(path.join(home, 'config.toml'), text.replace('hooks = true', 'hooks = false')));
assert(!config.isReviewedHookState(path.join(home, 'config.toml'), text + 'approval_policy = "never"'));
async function verifyShellLaunch() {
  const fs = require('node:fs');
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'genos hook review '));
  const policyPath = path.join(directory, 'worker-policy.json');
  const contract = require('./helpers/codexWorkerContractFixture.cjs').state('bounded_worker').codexWorker.contract;
  fs.writeFileSync(policyPath, JSON.stringify(contract));
  const { assertDenial } = require('../bin/codex-hook-self-test.cjs');
  try {
    await assertDenial(hook, { policyPath });
    await assert.rejects(assertDenial({ command: 'GENOS_MISSING_HOOK_EXECUTABLE' }, { policyPath }),
      { code: 'CODEX_WORKER_HOOK_SELF_TEST_FAILED' });
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
  console.log('Codex worker hook trust, shell denial and narrow persistent review state: PASS');
}

verifyShellLaunch().catch(error => { console.error(error); process.exitCode = 1; });
