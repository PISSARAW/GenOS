'use strict';
const { digest } = require('./biologicalIntegrity');
const { biologyError } = require('./biologicalWorkerStore');

function finiteMeasurement(value) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0) throw biologyError('BIOLOGICAL_WORKER_COST_INVALID');
  return value;
}

function measuredTokens(payload, usage) {
  const input = usage.input_tokens ?? usage.prompt_tokens;
  const output = usage.output_tokens ?? usage.completion_tokens;
  if (input !== undefined && output !== undefined) {
    const measuredInput = finiteMeasurement(input);
    const measuredOutput = finiteMeasurement(output);
    const cached = usage.cached_input_tokens ?? usage.cache_read_input_tokens ?? 0;
    const measuredCached = Math.min(measuredInput, finiteMeasurement(cached));
    return measuredInput - measuredCached + measuredOutput;
  }
  const total = payload.tokens ?? usage.total_tokens ?? usage.tokens;
  if (total !== undefined) return finiteMeasurement(total);
  return null;
}

function usageMeasurements(event) {
  const payload = event.payload || {};
  const usage = payload.usage || payload.item?.usage || {};
  return { tokens: measuredTokens(payload, usage),
    usd: finiteMeasurement(payload.costUsd ?? payload.cost_usd ?? usage.cost_usd) };
}

function hasDetailedTokenUsage(item) {
  const usage = item.event.payload?.usage || item.event.payload?.item?.usage || {};
  return (usage.input_tokens ?? usage.prompt_tokens) !== undefined
    && (usage.output_tokens ?? usage.completion_tokens) !== undefined;
}

function observationsForField(observations, field) {
  const cumulative = observations.filter(item =>
    item.event.payload?.modelUsageAccounting?.scope === 'execution_run_measured_total');
  if (cumulative.length) return cumulative.slice(-1);
  if (field !== 'tokens' || !observations.some(hasDetailedTokenUsage)) return observations;
  return observations.filter(hasDetailedTokenUsage);
}

function summed(observations, field) {
  const selected = observationsForField(observations, field);
  const values = selected.map(item => usageMeasurements(item.event)[field]).filter(value => value !== null);
  if (!values.length) return null;
  return Number(values.reduce((total, value) => total + value, 0).toFixed(9));
}

function register(name, unit, quantity) {
  return { register: name, unit, quantity, measurement: quantity === null ? 'unavailable' : 'observed',
    source: unit === 'USD' ? 'provider_cost_telemetry' : 'runtime_telemetry' };
}

function costs(observations, run) {
  return [register('worker_llm_tokens', 'token', summed(observations, 'tokens')),
    register('worker_provider_billing', 'USD', summed(observations, 'usd')),
    register('worker_runtime', 'millisecond', finiteMeasurement(run.metrics?.latencyMs ?? null))];
}

function terminalObservation(observations) {
  const { FINAL_EVENTS } = require('./strategyExecutionEvents');
  return observations.filter(item => FINAL_EVENTS.has(item.event.eventType)).at(-1) || null;
}

function evidenceSnapshot(observations) {
  const terminal = terminalObservation(observations);
  const payload = terminal?.event.payload || {};
  const report = payload.evidenceReport || payload.report || null;
  const proof = payload.noAnswerProof || null;
  return { report, noAnswerProof: proof, terminalEvent: terminal?.event.eventType || null,
    observations: observations.map(item => item.hash), hash: digest({ report, proof }) };
}

function hasResultEvidence(evidence) {
  if (evidence.noAnswerProof?.proven === true) return true;
  const claims = evidence.report?.claims;
  return Array.isArray(claims) && claims.length > 0
    && claims.every(claim => Array.isArray(claim.evidence) && claim.evidence.length > 0);
}

function budgetAssessment(receipt, binding) {
  const limits = { token: binding.budget.tokens, USD: binding.budget.costUsd, millisecond: binding.budget.latencyMs };
  const experimental = require('./experimentalBudgetContract').enabled(binding.budget) && binding.budget.costUsd === null;
  const missing = receipt.costs.filter(item => item.quantity === null && !(experimental && item.unit === 'USD'))
    .map(item => item.register);
  const exceeded = receipt.costs.filter(item => item.quantity !== null && item.quantity > limits[item.unit]).map(item => item.register);
  return { satisfied: missing.length === 0 && exceeded.length === 0 && receipt.accounting.consistent, missing, exceeded,
    ...(experimental ? { accountingMode: binding.budget.accountingMode, costUsdMeasured: false } : {}) };
}

function accounting(observations, run) {
  const tokens = summed(observations, 'tokens');
  const usd = summed(observations, 'usd');
  const metrics = run.metrics || {};
  const accountedTokens = Number(metrics.cachedInputTokens) > 0 ? metrics.billableTokens : metrics.tokens;
  const tokenMatch = tokens === null || tokens === accountedTokens;
  const usdMatch = usd === null || Math.abs(usd - metrics.costUsd) <= 0.000001;
  return { consistent: tokenMatch && usdMatch && observations.length === metrics.events,
    observedEvents: observations.length, recordedEvents: metrics.events, tokenMatch, usdMatch };
}

module.exports = { usageMeasurements, costs, terminalObservation, evidenceSnapshot, hasResultEvidence, budgetAssessment, accounting };
