'use strict';

const MODE = 'experimental_tokens_duration';
const fail = (message) => {
  throw Object.assign(new Error(message), { code: 'EXPERIMENTAL_BUDGET_INVALID' });
};

function enabled(value) { return value?.accountingMode === MODE; }

function validateMode(value) {
  if (value.accountingMode !== undefined && !enabled(value)) fail('Unknown accounting mode.');
}

function positiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value <= 0) fail(`${name} must be a positive integer.`);
  return value;
}

function validateBudget(budget) {
  if (!enabled(budget)) fail('Explicit experimental accounting mode required.');
  if (budget.costUsd !== null) fail('Experimental USD cost must be explicitly null (unknown).');
  positiveInteger(budget.tokens, 'tokens');
  positiveInteger(budget.latencyMs, 'latencyMs');
  return budget;
}

function validateExecutionBudget(budget) {
  const nativeZero = budget.deterministic === true && budget.tokens === 0;
  validateBudget(nativeZero ? { ...budget, tokens: 1 } : budget);
}

function validateScope(scope) {
  if (!enabled(scope) || typeof scope.id !== 'string' || !scope.id.trim()) fail('Invalid experimental scope.');
  if (scope.costUsd !== null) fail('An experimental scope cannot certify a USD ceiling.');
  positiveInteger(scope.tokens, 'scope tokens');
  positiveInteger(scope.deadlineAt, 'scope deadlineAt');
  return scope;
}

function usageOf(usage) {
  const input = usage?.input_tokens;
  const output = usage?.output_tokens;
  const cached = usage?.cached_input_tokens ?? 0;
  if (![input, output, cached].every((n) => Number.isSafeInteger(n) && n >= 0)) return null;
  if (cached > input || !Number.isSafeInteger(input + output)) return null;
  return { inputTokens: input, outputTokens: output, cachedInputTokens: cached,
    tokens: input + output, billableTokens: input - cached + output };
}

module.exports = { MODE, enabled, validateMode, validateBudget, validateExecutionBudget,
  validateScope, positiveInteger, usageOf, fail };
