'use strict';

const { fail } = require('./liveMorphogenesisPolicy');

function budgetSignal(run, session) {
  const threshold = run.adaptiveMorphogenesis.budgetPressureRatio;
  if (threshold === undefined) return [];
  const measuredTokens = session.budget.tokens;
  const limit = session.contract.budgetMaxTokens;
  if (session.budget.usageComplete !== true || !Number.isSafeInteger(measuredTokens) || measuredTokens <= 0
    || !Number.isSafeInteger(limit) || limit <= 0 || measuredTokens > limit) {
    throw fail('ATEAM_AUTO_MORPH_USAGE_UNVERIFIED',
      'Resource signals need complete authenticated quality usage within budget.');
  }
  const ratio = measuredTokens / limit;
  return ratio >= threshold
    ? [{ code: 'GQEL_BUDGET_PRESSURE', measuredTokens, limit, ratio, threshold }] : [];
}

module.exports = { budgetSignal };
