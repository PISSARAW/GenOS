'use strict';

const { randomUUID } = require('node:crypto');
const routeService = require('./codex-experimental-route.cjs');
const contract = require('../src/services/experimentalBudgetContract');
const store = require('../src/services/experimentalBudgetStore');

function stop(state, reason) {
  require('./agent-runtime-events.cjs').stopForBudget(state, {
    dimension: 'experimental_collective', observed: reason,
    limit: state.experimentalBudget.scope.tokens, detail: `Experimental collective halted: ${reason}.` });
}

function enqueue(state, action) {
  const runtime = state.experimentalBudget;
  runtime.pending = runtime.pending.then(action).catch((error) => {
    runtime.failed = true;
    stop(state, error.code || error.message);
  });
}

async function start(state) {
  if (!routeService.requested(state.mission)) return;
  const route = await routeService.open(state.mission);
  const id = `codex-session:${randomUUID()}`;
  try {
    await store.reserve(route.db, { id, scopeId: route.scope.id,
      agentId: state.mission.agentId, tokens: route.budget.tokens });
  } catch (error) { await route.db.close(); throw error; }
  state.experimentalBudget = { ...route, id, pending: Promise.resolve(), sequence: 0,
    openTurns: 0, receipts: 0, invalid: false, failed: false, closed: false,
    usage: { tokens: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, billableTokens: 0 } };
  state.observedCostUsd = null;
  state.experimentalBudget.timer = setInterval(() => poll(state), 250);
  state.experimentalBudget.timer.unref();
  state.executionBudget.latencyMs = Math.min(route.budget.latencyMs,
    Math.max(1, route.scope.deadlineAt - Date.now()));
  state.emit({ eventType: 'EXPERIMENTAL_BUDGET_RESERVED', action: 'RESERVE_SESSION',
    detail: 'Experimental token reservation created; USD cost is unknown.',
    payload: { accountingMode: contract.MODE, reservationId: id,
      scopeId: route.scope.id, tokens: route.budget.tokens, deadlineAt: route.scope.deadlineAt,
      costUsd: null, costStatus: 'unknown', enforcement: 'observed_session_usage' } });
}

function poll(state) {
  const runtime = state.experimentalBudget;
  if (runtime.closed || runtime.polling) return;
  runtime.polling = true;
  enqueue(state, async () => {
    try {
      const current = await store.status(runtime.db, runtime.scope.id);
      if (current.haltedReason || current.expired) stop(state, current.haltedReason || 'collective_deadline');
    } finally { runtime.polling = false; }
  });
}

function markStarted(state) {
  if (!state.experimentalBudget) return;
  enqueue(state, () => store.markStarted(state.experimentalBudget.db, state.experimentalBudget.id));
}

function addUsage(runtime, usage) {
  for (const key of Object.keys(runtime.usage)) runtime.usage[key] += usage[key];
  if (!Object.values(runtime.usage).every(Number.isSafeInteger)) runtime.invalid = true;
}

function observe(state, event) {
  const runtime = state.experimentalBudget;
  if (!runtime || runtime.closed) return;
  if (event.type === 'turn.started') runtime.openTurns += 1;
  if (event.type === 'turn.failed') runtime.invalid = true;
  if (event.type !== 'turn.completed') return;
  runtime.openTurns = Math.max(0, runtime.openTurns - 1);
  const usage = contract.usageOf(event.usage);
  if (!usage) { runtime.invalid = true; stop(state, 'invalid_token_receipt'); return; }
  runtime.receipts += 1;
  addUsage(runtime, usage);
  state.tokenUsageObserved = true;
  state.exactTokens = runtime.usage.billableTokens;
  const snapshot = { id: runtime.id, usage: { ...runtime.usage }, sequence: ++runtime.sequence };
  enqueue(state, async () => {
    const status = await store.observe(runtime.db, snapshot);
    if (status.haltedReason) stop(state, status.haltedReason);
  });
  if (runtime.invalid) stop(state, 'invalid_token_receipt');
  else if (runtime.usage.tokens > runtime.budget.tokens) require('./agent-runtime-events.cjs').stopForBudget(state, {
    dimension: 'experimental_session_tokens', observed: runtime.usage.tokens, limit: runtime.budget.tokens });
}

function account(state, event) {
  state.eventCount += 1;
  // Only turn.completed carries a turn receipt; do not re-count embedded tool payloads.
  observe(state, event);
}

function complete(state, code) {
  const runtime = state.experimentalBudget;
  return code === 0 && !runtime.invalid && !runtime.failed
    && runtime.openTurns === 0 && runtime.receipts > 0;
}

async function finish(state, code) {
  const runtime = state.experimentalBudget;
  if (!runtime || runtime.closed) return;
  clearInterval(runtime.timer);
  await runtime.pending;
  runtime.closed = true;
  state.tokenUsageUnknown = runtime.invalid || runtime.openTurns > 0 || runtime.receipts === 0;
  try {
    const status = await store.finish(runtime.db, { id: runtime.id, complete: complete(state, code) });
    if (status.haltedReason) stop(state, status.haltedReason);
    state.emit({ eventType: 'EXPERIMENTAL_BUDGET_RECONCILED', action: 'RECONCILE_SESSION',
      detail: 'Experimental shared usage recorded; USD cost remains unknown.',
      payload: { ...status, reservationId: runtime.id, sessionUsage: runtime.usage,
        completeReceipt: complete(state, code) } });
  } finally { await runtime.db.close(); }
}

function usagePayload(state, payload) {
  const runtime = state.experimentalBudget;
  if (!runtime || !payload?.usage) return payload;
  return { ...payload, usage: { ...payload.usage, tokens: runtime.usage.tokens,
    input_tokens: runtime.usage.inputTokens, output_tokens: runtime.usage.outputTokens,
    cached_input_tokens: runtime.usage.cachedInputTokens, cost_usd: null,
    accountingMode: contract.MODE, costStatus: 'unknown',
    usageComplete: !runtime.invalid && runtime.receipts > 0 && runtime.openTurns === 0 },
  modelUsageAccounting: { scope: 'execution_run_measured_total',
    accountingMode: contract.MODE,
    complete: !runtime.invalid && runtime.receipts > 0 && runtime.openTurns === 0 } };
}

module.exports = { start, markStarted, observe, account, finish, usagePayload };
