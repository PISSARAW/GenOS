'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const fixture = require('./helpers/codexWorkerContractFixture.cjs');
const guard = require('../bin/codex-worker-contract.cjs');
const { KINDS, grantBoundedDelegation } = require('../src/services/agents/workerKindService');
const { ALWAYS_NATIVE } = require('../src/services/agents/workerExecutorRegistry');
const prompt = require('../bin/agent-runtime-prompt.cjs');

for (const kind of Object.keys(KINDS)) {
  if (ALWAYS_NATIVE.has(kind)) {
    assert.throws(() => fixture.state(kind), /requires its native executor/);
    continue;
  }
  const state = fixture.state(kind);
  const report = fixture.report(kind);
  if (kind === 'recovery_worker') assert.throws(() => guard.validateReport(state, report), /native recovery/);
  else assert.doesNotThrow(() => guard.validateReport(state, report), kind);
  const invented = structuredClone(report);
  invented.claims[0].evidence = ['invented://receipt'];
  assert.throws(() => guard.validateReport(state, invented), /Unwitnessed worker references/, kind);
  assert.doesNotThrow(() => guard.validateReport(state, { outcome: 'unresolved', claims: [], uncertainties: ['Missing evidence'] }));
}

const adaptive = fixture.state('adaptive_worker');
const changed = fixture.report('adaptive_worker');
changed.strategyTrace = Array.from({ length: 4 }, () => ({ ...changed.strategyTrace[0], decision: 'changed' }));
assert.throws(() => guard.validateReport(adaptive, changed), /persisted worker contract|strategy-change limit/);
const artifactRules = require('../src/services/agents/workerArtifactKindRules');
assert.equal(artifactRules.kindArtifactIsInvalid({ kind: 'adaptive_worker', type: 'dossier',
  content: changed, contract: adaptive.codexWorker.contract }), true);
changed.strategyTrace = [{ ...changed.strategyTrace[0], strategy: 'invented' }];
assert.throws(() => guard.validateReport(adaptive, changed), /Unassigned strategy/);
const creative = fixture.report('creative_worker');
creative.cognitiveTrace = Array.from({ length: 3 }, () => ({ decision: 'changed' }));
assert.throws(() => guard.validateReport(fixture.state('creative_worker'), creative), /cognitive-change limit/);
const handoff = fixture.report('liaison_worker');
delete handoff.handoff.delivery;
assert.throws(() => guard.validateReport(fixture.state('liaison_worker'), handoff), /parent_dossier/);
handoff.handoff.delivery = 'parent_dossier';
handoff.handoff.recipientAcknowledged = true;
assert.throws(() => guard.validateReport(fixture.state('liaison_worker'), handoff), /acknowledgement/);

const scout = fixture.state('scout_cell');
guard.observe(scout, { type: 'turn.started' });
assert.throws(() => guard.observe(scout, { type: 'turn.started' }), /turns limit/);
const tool = (id, name, args = {}) => ({ type: 'item.started', item: { id, type: 'mcp_tool_call', name, arguments: args } });
assert.throws(() => guard.observe(scout, tool('denied', 'genos_run')), /not authorized/);
const leased = fixture.state('liaison_worker');
leased.codexWorker.toolLease = [];
assert.throws(() => guard.observe(leased, tool('outside-lease', 'genos_worker_publish')), /outside the worker lease/);
assert.throws(() => guard.observe(scout, { type: 'item.started', item: { type: 'command_execution' } }), /no command execution/);
assert.throws(() => guard.observe(scout, { type: 'item.started', item: { type: 'file_change' } }), /no write authority/);
const liaison = fixture.state('liaison_worker');
for (let index = 0; index < 32; index++) guard.observe(liaison, tool(String(index), 'genos_worker_publish'));
guard.observe(liaison, tool('0', 'genos_worker_publish'));
assert.throws(() => guard.observe(liaison, tool('33', 'genos_worker_publish')), /messages limit/);

const witnessed = fixture.state('verifier_worker');
const observation = { type: 'item.completed', item: { id: 'tool-1', type: 'mcp_tool_call',
  name: 'genos_inspect', result: { content: [{ type: 'text', text: JSON.stringify({ evidence: ['receipt://observed'] }) }] } } };
guard.observe(witnessed, observation);
const verified = fixture.report('verifier_worker');
verified.claims[0].evidence = ['receipt://observed'];
assert.doesNotThrow(() => guard.validateReport(witnessed, verified));
const failed = fixture.state('verifier_worker');
guard.observe(failed, { ...observation, item: { ...observation.item, status: 'failed' } });
assert.throws(() => guard.validateReport(failed, verified), /Unwitnessed/);
const returnedError = fixture.state('verifier_worker');
guard.observe(returnedError, { ...observation, item: { ...observation.item,
  result: { structuredContent: { success: false, evidence: ['receipt://observed'] } } } });
assert.throws(() => guard.validateReport(returnedError, verified), /Unwitnessed/);
const assignedScope = fixture.state('bounded_worker', { scope: '/assigned' });
assert.throws(() => guard.validateReport(assignedScope, fixture.report('bounded_worker')), /assigned worker scope/);
const customStrategy = fixture.state('adaptive_worker', { allowedStrategies: ['assigned'] });
assert.throws(() => guard.validateReport(customStrategy, fixture.report('adaptive_worker')), { code: 'CODEX_WORKER_CONTRACT_VIOLATION' });
assert.equal(guard.sandboxMode({ ...scout, allowFileEdits: true }), 'read-only');

const delegated = fixture.state('sub_orchestrator');
grantBoundedDelegation(delegated.codexWorker.contract, 2);
delegated.mission.workerContractJson = JSON.stringify(delegated.codexWorker.contract);
assert.match(prompt.buildAuthorityInstruction(delegated.mission, true), /genos_delegate_worker/);
assert.doesNotMatch(prompt.buildAuthorityInstruction(delegated.mission, true), /Do not spawn peer agents/);
assert.match(prompt.buildAuthorityInstruction(fixture.state('bounded_worker').mission, true), /Do not spawn peer agents/);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-codex-worker-contract-'));
function hook(state, input) {
  const filename = guard.writePolicy(state, root);
  return spawnSync(process.execPath, [path.resolve(__dirname, '../bin/genos-pre-tool-policy.cjs')], {
    input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env,
      GENOS_CODEX_WORKER_POLICY: filename, GENOS_ALLOW_FILE_EDITS: 'true',
      GENOS_ALLOWED_COMMANDS_JSON: '["node --version"]' } });
}
function denied(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, 'deny');
}
function allowed(result) {
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
}
try {
  denied(hook(scout, { tool_name: 'exec_command', tool_input: { cmd: 'node --version' } }));
  denied(hook(scout, { tool_name: 'apply_patch', tool_input: {} }));
  denied(hook(delegated, { tool_name: 'spawn_agent', tool_input: {} }));
  const limited = fixture.state('liaison_worker');
  limited.codexWorker.contract.limits.maxMessages = 1;
  const call = { tool_name: 'mcp__genos__genos_worker_publish', tool_input: {} };
  allowed(hook(limited, call));
  denied(hook(limited, call));
  fs.writeFileSync(path.join(root, 'worker-policy.json.lock'), 'busy');
  denied(hook(limited, call));
  fs.unlinkSync(path.join(root, 'worker-policy.json.lock'));
  const strategy = { tool_name: 'mcp__genos__genos_change_strategy', tool_input: { strategy: 'invented' } };
  denied(hook(adaptive, strategy));
  const corrupt = spawnSync(process.execPath, [require.resolve('../bin/genos-pre-tool-policy.cjs')], {
    input: '{', encoding: 'utf8' });
  denied(corrupt);
  strategy.tool_input.strategy = 'controlled_probe';
  for (let count = 0; count < 3; count++) allowed(hook(adaptive, strategy));
  denied(hook(adaptive, strategy));
  fs.writeFileSync(path.join(root, 'worker-policy.json'), '{');
  const policy = require('../bin/codex-worker-tool-policy.cjs');
  const previous = process.env.GENOS_CODEX_WORKER_POLICY;
  process.env.GENOS_CODEX_WORKER_POLICY = path.join(root, 'worker-policy.json');
  assert.throws(() => policy.authorize(call));
  if (previous === undefined) delete process.env.GENOS_CODEX_WORKER_POLICY;
  else process.env.GENOS_CODEX_WORKER_POLICY = previous;
} finally { fs.rmSync(root, { recursive: true, force: true }); }

console.log('Codex worker contracts: 20 kinds, pre-tool refusals, observed limits and evidence guards PASS.');
