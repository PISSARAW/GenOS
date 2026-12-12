'use strict';

const assert = require('node:assert/strict');
const { budgetSignal } = require('../src/services/aTeam/adaptation/liveMorphogenesisBudgetSignal');
const run = { adaptiveMorphogenesis: { budgetPressureRatio: 0.5 } };
const session = { budget: { tokens: 50, usageComplete: true }, contract: { budgetMaxTokens: 100 } };
for (const tokens of [undefined, null, NaN, Infinity, -1, 0, 0.5, 101]) {
  assert.throws(() => budgetSignal(run, { ...session, budget: { tokens, usageComplete: true } }),
    { code: 'ATEAM_AUTO_MORPH_USAGE_UNVERIFIED' });
}
for (const usageComplete of [false, undefined, 'true', 1]) {
  assert.throws(() => budgetSignal(run, { ...session, budget: { tokens: 50, usageComplete } }),
    { code: 'ATEAM_AUTO_MORPH_USAGE_UNVERIFIED' });
}
for (const budgetMaxTokens of [0, -1, 0.5, Infinity, undefined]) {
  assert.throws(() => budgetSignal(run, { ...session, contract: { budgetMaxTokens } }),
    { code: 'ATEAM_AUTO_MORPH_USAGE_UNVERIFIED' });
}
assert.deepEqual(budgetSignal(run, { ...session, budget: { tokens: 49, usageComplete: true } }), []);
assert.equal(budgetSignal(run, session)[0].ratio, 0.5);
assert.equal(budgetSignal(run, { ...session, budget: { tokens: 51, usageComplete: true } })[0].ratio, 0.51);
assert.deepEqual(budgetSignal({ adaptiveMorphogenesis: {} }, session), []);
console.log('03.04: incomplete usage rejected; exact threshold boundaries passed. Scope: signal unit contract.');
