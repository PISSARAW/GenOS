'use strict';
const assert = require('node:assert/strict');
const epochs = require('../src/services/morphogenesis/morphogenesisEpochBudget');

for (const maxEpochs of [0, 1, 2, 12]) {
  let state = epochs.createEpochBudget(120, { maxEpochs }, 10);
  let count = 0;
  let reserved = 0;
  for (;;) {
    const next = epochs.reserveEpoch(state, 1);
    if (next.status !== 'reserved') break;
    reserved += next.reservedTokens;
    count++;
    assert.ok(count <= maxEpochs);
    assert.equal(epochs.reserveEpoch(next.budget, 1).reason, 'epoch_already_active');
    state = epochs.settleEpoch(next.budget, next.epoch, 'evaluated');
    assert.equal(state.remaining + reserved, state.total);
  }
  assert.equal(count, maxEpochs);
}
for (const total of [0, 1, 9]) {
  assert.equal(epochs.reserveEpoch(epochs.createEpochBudget(total, {}, 10), 1).reason,
    'budget_below_minimum_tranche');
}
console.log('15.04: epoch loop stops at configured limits or insufficient tokens and prevents overlapping epochs. Wall-time runtime remains separate.');
