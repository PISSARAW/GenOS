'use strict';

const enforcement = require('../src/services/agents/workerContractEnforcement');
const artifacts = require('../src/services/agents/workerArtifactContract');
const evidence = require('./codex-worker-evidence.cjs');

function failure(message) {
  return Object.assign(new Error(message), { code: 'CODEX_WORKER_CONTRACT_VIOLATION' });
}

function contractFor(mission) {
  if (typeof mission.workerContractJson === 'string') return JSON.parse(mission.workerContractJson);
  return mission.workerContract;
}

function initialize(state) {
  if (!state.isWorker) return;
  const contract = contractFor(state.mission);
  const kind = contract?.identity?.workerKind;
  enforcement.assertRuntimeContract(contract, kind);
  validateLists(contract.mission);
  if (state.mission.workerKind && state.mission.workerKind !== kind) throw failure('Worker kind mismatch.');
  if (contract.identity.parentId !== state.mission.orchestratorAgentId) throw failure('Worker parent mismatch.');
  if (require('../src/services/agents/workerExecutorRegistry').ALWAYS_NATIVE.has(kind)) {
    throw failure(`Worker '${kind}' requires its native executor.`);
  }
  state.codexWorker = { contract, turns: 0, messages: 0, strategyChanges: 0,
    toolLease: state.toolLease,
    seen: new Set(), references: new Set(['mission', ...(contract.mission.allowedEvidenceRefs || [])]) };
}

function validateLists(mission) {
  for (const name of ['allowedStrategies', 'allowedEvidenceRefs']) {
    const items = mission[name];
    if (items === undefined) continue;
    if (!Array.isArray(items) || items.some(item => typeof item !== 'string' || !item.trim())) {
      throw failure(`Invalid persisted ${name}.`);
    }
  }
}

function writePolicy(state, root) {
  if (!state.codexWorker) return '';
  const path = require('node:path').join(root, 'worker-policy.json');
  const fs = require('node:fs');
  fs.writeFileSync(path, JSON.stringify({ ...state.codexWorker.contract,
    runtimeToolLease: state.codexWorker.toolLease }), { mode: 0o600 });
  if (!fs.existsSync(`${path}.counts`)) fs.writeFileSync(`${path}.counts`, JSON.stringify({
    maxMessages: state.codexWorker.messages, maxStrategyChanges: state.codexWorker.strategyChanges
  }), { flag: 'wx', mode: 0o600 });
  return path;
}

function sandboxMode(state) {
  const writable = state.allowFileEdits && (!state.codexWorker || state.codexWorker.contract.authority.write);
  return writable ? 'workspace-write' : 'read-only';
}

function strategies(contract) {
  return contract.mission.allowedStrategies || ['controlled_probe', 'bounded_search', 'causal_bisection'];
}

function increment(witness, name, maximum) {
  witness[name] += 1;
  if (Number.isFinite(maximum) && witness[name] > maximum) throw failure(`Worker ${name} limit exceeded.`);
}

function toolName(item) {
  return String(item.name || item.tool || '').split('__').pop();
}

function toolArguments(item) {
  return typeof item.arguments === 'string' ? JSON.parse(item.arguments) : item.arguments || {};
}

function observe(state, event) {
  const witness = state.codexWorker;
  if (!witness) return;
  if (event.type === 'turn.started') increment(witness, 'turns', witness.contract.limits.maxIterations);
  const item = event.item;
  observeNative(witness, item);
  if (!item || item.type !== 'mcp_tool_call') return;
  if (!['item.started', 'item.completed'].includes(event.type)) return;
  const key = item.id;
  if (!key) throw failure('MCP tool call has no observable identity.');
  if (!witness.seen.has(key)) {
    witness.seen.add(key);
    authorizeCall(witness, item);
  }
  if (completedSuccessfully(event)) {
    evidence.observe(witness, item);
  }
}

function observeNative(witness, item) {
  const tool = { command_execution: 'exec_command', file_change: 'apply_patch',
    collab_agent_tool_call: 'spawn_agent' }[item?.type];
  if (!tool) return;
  try { require('./codex-worker-tool-policy.cjs').authorizeNative(witness.contract, { tool_name: tool }); }
  catch (error) { throw failure(error.message); }
}

function completedSuccessfully(event) {
  return event.type === 'item.completed' && !event.item.error && event.item.status !== 'failed';
}

function authorizeCall(witness, item) {
  const name = toolName(item);
  const args = toolArguments(item);
  if (Array.isArray(witness.toolLease) && !witness.toolLease.includes(name)) throw failure('Tool is outside the worker lease.');
  enforcement.assertWorkerToolAllowed(witness.contract, name, args);
  if (name === 'genos_worker_publish') increment(witness, 'messages', witness.contract.limits.maxMessages);
  if (name !== 'genos_change_strategy') return;
  const selected = args.strategy || args.strategy_id;
  if (!strategies(witness.contract).includes(selected)) throw failure('Unassigned worker strategy.');
  increment(witness, 'strategyChanges', witness.contract.limits.maxStrategyChanges);
}

function validateTrace(content, contract) {
  const trace = content.strategyTrace;
  if (!Array.isArray(trace)) return;
  if (trace.some(entry => !strategies(contract).includes(entry.strategy))) throw failure('Unassigned strategy in report.');
  const changes = trace.filter(entry => entry.decision === 'changed').length;
  if (changes > contract.limits.maxStrategyChanges) throw failure('Reported strategy-change limit exceeded.');
}

function validateReport(ctx, report) {
  const witness = ctx.codexWorker;
  if (!witness || report.outcome !== 'success') return;
  const kind = witness.contract.identity.workerKind;
  const inspected = artifacts.inspectWorkerArtifact(kind, report);
  if (!inspected.artifact) throw failure(`Invalid ${kind} artifact: ${inspected.issues.join(', ')}.`);
  const artifact = inspected.artifact;
  if (require('../src/services/agents/workerArtifactKindRules').kindArtifactIsInvalid({
    kind, type: artifact.type, content: artifact.content, contract: witness.contract })) {
    throw failure('Artifact does not match the persisted worker contract.');
  }
  validateTrace(artifact.content, witness.contract);
  if (kind === 'bounded_worker' && witness.contract.mission.scope
      && artifact.content.scopeCompletion.scopeRef !== witness.contract.mission.scope) {
    throw failure('Reported scope does not match the assigned worker scope.');
  }
  evidence.validate({ witness, report, artifact });
}

function instruction(mission) {
  const contract = contractFor(mission);
  if (!contract) return '';
  return 'Codex worker execution contract: iterations count observable turn.started events; '
    + 'strategy and cognitive limits do not measure hidden model reasoning. '
    + `Allowed strategy identifiers: ${JSON.stringify(strategies(contract))}. `
    + `Assigned scope reference: ${JSON.stringify(contract.mission.scope)}. `
    + `Allowed input evidence references: ${JSON.stringify(['mission', ...(contract.mission.allowedEvidenceRefs || [])])}. `
    + 'Other references require an observed tool result. A recovery success requires native execution; '
    + 'a parent-dossier handoff must declare delivery="parent_dossier" and recipientAcknowledged=false.';
}

function checkReport(ctx, report) {
  try { validateReport(ctx, report); return true; }
  catch (error) {
    ctx.emit({ eventType: 'HARD_INVARIANT_FAILURE', action: 'WORKER_CONTRACT_GUARD',
      severity: 'error', status: 'blocked', detail: error.message, payload: { code: error.code } });
    return false;
  }
}

async function validateFinalReport(ctx, report, next) {
  if (!checkReport(ctx, report)) return false;
  return next(ctx, report);
}

module.exports = { initialize, observe, validateReport, checkReport, instruction, contractFor,
  writePolicy, sandboxMode, validateFinalReport };
