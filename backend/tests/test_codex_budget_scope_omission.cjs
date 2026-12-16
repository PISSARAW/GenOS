'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const support = require('../bin/codex-cli-shared-budget.cjs');

async function main() {
  const world = await fixture.create();
  try {
    const budget = { accountingMode: 'experimental_tokens_duration', tokens: 100000,
      latencyMs: 120000, events: 100, costUsd: null };
    const group = await fixture.collective(world, budget);
    const child = await fixture.child(group);
    for (const agentId of [group.parentId, child]) {
      const original = fixture.mission(group, agentId);
      const stripped = { ...original, modelBudgetScopeJson: '',
        executionBudgetJson: JSON.stringify({ tokens: 10000, latencyMs: 60000 }) };
      await assert.rejects(support.assertSupported(stripped), { code: 'MISSION_MODEL_BUDGET_SCOPE_REQUIRED' });
      await assert.rejects(support.assertSupported({ ...stripped, orchestratorAgentId: 'forged-parent' }),
        { code: 'MISSION_MODEL_BUDGET_SCOPE_REQUIRED' });
    }
    const after = await require('../src/services/experimentalBudgetStore').status(world.db, group.scope.id);
    assert.equal(after.observedTokens, 0);
    assert.equal(after.chargedTokens, 0);
    console.log('Persisted parent budgets cannot be removed by stripping mode, scope or supplied parent identity: PASS');
  } finally { await fixture.close(world); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
