'use strict';

function metric(rows) {
  const complete = rows.filter(row => row.cost.complete);
  return { runs: rows.length, correct: rows.filter(row => row.judgment.correct === true).length,
    correctSuccesses: rows.filter(row => row.label === 'success' && row.judgment.correct === true).length,
    falseSuccesses: rows.filter(row => row.label === 'success' && row.judgment.correct === false).length,
    labelMatches: rows.filter(row => row.label === row.judgment.verdict).length,
    unresolved: rows.filter(row => row.label === 'unresolved').length,
    cost: { completeRuns: complete.length,
      inputTokens: complete.reduce((sum, row) => sum + row.cost.inputTokens, 0),
      outputTokens: complete.reduce((sum, row) => sum + row.cost.outputTokens, 0),
      providerCalls: complete.reduce((sum, row) => sum + row.cost.providerCalls, 0),
      wallMs: rows.reduce((sum, row) => sum + row.wallMs, 0), usd: null } };
}

function summary(rows) {
  const modes = ['one_shot', 'one_repair'].map(mode => ({ mode, ...metric(rows.filter(row => row.mode === mode)) }));
  const pairs = rows.filter(row => row.mode === 'one_shot').map(first => {
    const second = rows.find(row => row.mode === 'one_repair' && row.seed === first.seed);
    return { seed: first.seed, completePair: Boolean(second), identicalFirstRequest: first.firstRequestHash === second?.firstRequestHash,
      identicalFirstCandidate: typeof first.firstCandidate === 'string' && first.firstCandidate === second?.firstCandidate };
  });
  return { modes, pairs };
}

module.exports = { summary };
