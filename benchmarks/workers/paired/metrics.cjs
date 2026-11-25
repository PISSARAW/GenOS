'use strict';

function usage(response) {
  if (!Number.isInteger(response?.prompt_eval_count) || !Number.isInteger(response?.eval_count)) return null;
  return { inputTokens: response.prompt_eval_count, outputTokens: response.eval_count,
    totalTokens: response.prompt_eval_count + response.eval_count,
    providerDurationNs: response.total_duration ?? null, loadDurationNs: response.load_duration ?? null };
}

function ratio(numerator, denominator) { return denominator ? numerator / denominator : null; }

function metrics(rows) {
  const judged = rows.filter(row => typeof row.judgment?.correct === 'boolean');
  const successes = rows.filter(row => row.label === 'success');
  const correct = judged.filter(row => row.judgment.correct).length;
  const falseSuccesses = judged.filter(row => row.label === 'success' && !row.judgment.correct).length;
  const costed = rows.filter(row => row.cost?.complete === true);
  const inputTokens = costed.reduce((sum, row) => sum + row.cost.inputTokens, 0);
  const outputTokens = costed.reduce((sum, row) => sum + row.cost.outputTokens, 0);
  const labelMatches = judged.filter(row => row.label === row.judgment.verdict).length;
  return { runs: rows.length, oracleAvailable: judged.length, correct, accuracy: ratio(correct, rows.length),
    falseSuccesses, falseSuccessRate: ratio(falseSuccesses, rows.length),
    successPrecision: ratio(successes.length - falseSuccesses
      - successes.filter(row => row.judgment?.correct === null).length, successes.length),
    labelMatches, labelAccuracy: ratio(labelMatches, rows.length),
    cost: { completeRuns: costed.length, totalRuns: rows.length, inputTokens, outputTokens,
      totalTokens: inputTokens + outputTokens,
      providerCalls: costed.reduce((sum, row) => sum + row.cost.providerCalls, 0),
      wallMs: rows.reduce((sum, row) => sum + row.wallMs + row.judgment.wallMs + (row.proof?.wallMs || 0), 0),
      usd: null, electricityMeasured: false } };
}

function summary(rows) {
  const kinds = [...new Set(rows.map(row => row.workerKind))];
  const perKind = kinds.map(workerKind => ({ workerKind,
    serviceComparable: rows.filter(row => row.workerKind === workerKind).every(row => row.serviceComparable),
    genos: metrics(rows.filter(row => row.workerKind === workerKind && row.arm === 'genos')),
    direct: metrics(rows.filter(row => row.workerKind === workerKind && row.arm === 'direct')) }));
  const comparable = rows.filter(row => row.serviceComparable);
  return { all: { genos: metrics(rows.filter(row => row.arm === 'genos')),
    direct: metrics(rows.filter(row => row.arm === 'direct')) },
  comparable: { genos: metrics(comparable.filter(row => row.arm === 'genos')),
    direct: metrics(comparable.filter(row => row.arm === 'direct')) }, perKind };
}

module.exports = { usage, metrics, summary };
