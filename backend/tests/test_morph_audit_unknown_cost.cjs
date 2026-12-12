'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/missionProtocolsMorphFixture');
const budget = require('../src/services/modelBudgetReservationService');

async function main() {
  const ctx = await fixture.create();
  try {
    const scope = { ...ctx.req.tenant, budgetReservationId: 'audit-cost', maxCostUsd: 1, budgetMaxTokens: 100 };
    const reservation = await budget.reserve({ db: ctx.db, ctx: scope,
      attempt: { id: 'audit-attempt', actionId: 'audit-action' }, tokens: 80, costUsd: 0.5 });
    const result = await budget.settle(ctx.db, reservation, { providerCalled: true, tokens: 60, costUsd: null });
    assert.equal(result.status, 'uncertain');
    const saved = await ctx.db.get('SELECT * FROM model_budget_reservations WHERE id=?', reservation.id);
    assert.equal(saved.actual_cost_usd, null);
    assert.equal(saved.actual_tokens, null);
    assert.equal(saved.reserved_tokens, 80);
    await assert.rejects(budget.reserve({ db: ctx.db, ctx: scope,
      attempt: { id: 'audit-overlap', actionId: 'audit-action' }, tokens: 21, costUsd: 0.1 }),
    { code: 'MODEL_COST_BUDGET_EXCEEDED' });
    console.log('15.02: unknown provider price stays unknown and retains the conservative reservation rather than fabricating a full cost.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
