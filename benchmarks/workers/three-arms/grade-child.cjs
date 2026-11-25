'use strict';

const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (input.item.workerKind === 'formal_worker' && !require('./proof-domain.cjs').allowed(input.answer?.source,
    input.item.methodContract.parameters.claim)) {
    process.stdout.write(JSON.stringify({ correct: false, verdict: 'failure', wallMs: 0 })); return;
  }
  process.env.GENOS_LEAN_EXECUTABLE = input.toolchain.executable;
  let evidence = input.actionEvidence;
  if (input.item.workerKind === 'recovery_worker') {
    evidence = { observedRestoredContent: fs.readFileSync(path.join(input.workspace, 'state.txt'), 'utf8') };
  }
  const judgment = await require('../paired/judge.cjs').judge({ item: input.item, answer: input.answer, evidence });
  if (input.item.id === 'bounded-code') judgment.correct = judgment.correct
    && fs.readFileSync(path.join(input.workspace, 'answer.gexpr'), 'utf8') === input.answer?.expression;
  judgment.verdict = judgment.correct === null ? 'unresolved' : judgment.correct ? 'success' : 'failure';
  process.stdout.write(JSON.stringify(judgment));
}

if (require.main === module) main().then(() => process.exit(0)).catch(error => {
  process.stdout.write(JSON.stringify({ correct: null, verdict: 'unresolved', error: error.message, wallMs: 0 }));
  process.exit(0);
});

module.exports = { main };
