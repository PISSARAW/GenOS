'use strict';

const assert = require('node:assert/strict');
const { cases } = require('./cases.cjs');
const { project } = require('./project.cjs');
const { judge } = require('./judge.cjs');
const { runCase } = require('../genos-adapter.cjs');

async function main() {
  for (const item of cases()) {
    if (['bounded-code', 'subgraph-delegation', 'lean-arithmetic', 'lean-theorem-proving'].includes(item.id)) continue;
    const execution = await runCase(item);
    const answer = project(item, execution);
    const judgment = await judge({ item, answer, evidence: execution });
    console.log(JSON.stringify({ caseId: item.id, answer, judgment }));
    assert.equal(judgment.correct, true, item.id);
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });

module.exports = { main };
