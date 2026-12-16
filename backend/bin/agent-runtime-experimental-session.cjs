'use strict';

const budget = require('./codex-experimental-budget.cjs');
const { cleanup } = require('./agent-runtime-home.cjs');

async function run(state, startRuntime) {
  try { await startRuntime(state); }
  catch (error) {
    await finish(state, 1);
    cleanup(state);
    throw error;
  }
}

async function start(state) {
  await budget.start(state);
  if (!state.experimentalBudget) return;
  const emit = state.emit;
  state.emit = (event) => emit({ ...event, payload: budget.usagePayload(state, event.payload) });
}

function spawned(state) {
  state.child.once('spawn', () => budget.markStarted(state));
}

async function admitSpawn(state) {
  if (!state.experimentalBudget) return;
  const runtime = state.experimentalBudget;
  await runtime.pending;
  const status = await require('../src/services/experimentalBudgetStore').status(runtime.db, runtime.scope.id);
  if (state.budgetStopped || status.expired || status.haltedReason) {
    require('../src/services/experimentalBudgetContract').fail('Collective halted during CLI preparation.');
  }
}

async function finish(state, code) {
  if (!state.experimentalBudget) return;
  if (state.buffer) require('./agent-runtime-events.cjs').handleStdout(state, Buffer.from('\n'));
  try { await budget.finish(state, code); }
  catch (error) {
    require('./agent-runtime-events.cjs').stopForBudget(state, {
      dimension: 'experimental_collective', observed: error.message,
      limit: state.experimentalBudget.scope.tokens });
  }
}

async function failed(state, error) {
  state.emit({ eventType: 'AGENT_RUNTIME_ERROR', action: 'ERROR', detail: error.message,
    severity: 'error', status: 'error' });
  await finish(state, 1);
  cleanup(state);
  process.exitCode = 1;
}

module.exports = { run, start, spawned, admitSpawn, finish, failed };
