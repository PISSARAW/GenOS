'use strict';

function metric(rows) {
  const announced = rows.filter(row => row.label === 'success');
  const trueSuccesses = announced.filter(row => row.judgment.correct === true).length;
  const falseSuccesses = announced.filter(row => row.judgment.correct === false).length;
  const complete = rows.filter(row => row.usageComplete);
  return { runs: rows.length, candidateCorrect: rows.filter(row => row.judgment.correct === true).length,
    trueSuccesses, falseSuccesses, announcedSuccesses: announced.length,
    successPrecision: announced.length ? trueSuccesses / announced.length : null,
    acceptedCompletionRate: rows.length ? trueSuccesses / rows.length : null,
    abstentions: rows.filter(row => row.label === 'unresolved').length,
    unknownJudgments: rows.filter(row => row.judgment.correct === null).length,
    correctRestartSuccesses: rows.filter(row => row.restartLabel === 'success' && row.judgment.correct === true).length,
    cost: { completeUsageRuns: complete.length,
      measuredInputTokens: complete.reduce((sum, row) => sum + row.inputTokens, 0),
      measuredOutputTokens: complete.reduce((sum, row) => sum + row.outputTokens, 0),
      attemptedModelCalls: rows.reduce((sum, row) => sum + row.modelCalls, 0),
      realVerifierCalls: rows.reduce((sum, row) => sum + row.verifierCalls, 0),
      wallMs: rows.reduce((sum, row) => sum + row.wallMs, 0), usd: null } };
}

function summary(rows) {
  const conditions = ['cooperative', 'adversarial'];
  const arms = ['A_model_label', 'B_host_memory', 'C_genos_evidence'];
  const kinds = [...new Set(rows.map(row => row.workerKind))];
  return { byCondition: conditions.map(condition => ({ condition,
    arms: arms.map(arm => ({ arm, ...metric(rows.filter(row => row.condition === condition && row.arm === arm)) })) })),
  perKind: kinds.map(workerKind => ({ workerKind, conditions: conditions.map(condition => ({ condition,
    arms: arms.map(arm => ({ arm, ...metric(rows.filter(row => row.workerKind === workerKind && row.condition === condition && row.arm === arm)) })) })) })) };
}

module.exports = { summary, metric };
