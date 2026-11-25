'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { summary } = require('./summary.cjs');
const write = (root, name, value) => fs.writeFileSync(path.join(root, name), JSON.stringify(value, null, 2));

async function run(root) {
  const protocol = JSON.parse(fs.readFileSync(path.join(root, 'protocol.json'), 'utf8'));
  const source = JSON.parse(fs.readFileSync(path.join(root, 'source-manifest.json'), 'utf8'));
  const rows = [];
  for (const [index, seed] of protocol.seeds.entries()) {
    const order = index % 2 === 0 ? protocol.modes : [...protocol.modes].reverse();
    for (const mode of order) {
      console.log(JSON.stringify({ event: 'start', seed, mode: mode.id, at: new Date().toISOString() }));
      const row = await require('./trial.cjs').run({ root, protocol, source, mode, seed });
      rows.push(row);
      fs.appendFileSync(path.join(root, 'results.jsonl'), JSON.stringify(row) + '\n');
      write(root, 'summary.json', summary(rows));
      console.log(JSON.stringify({ event: 'finish', seed, mode: mode.id, label: row.label,
        correct: row.judgment.correct, calls: row.cost.providerCalls, error: row.missionError }));
    }
  }
  write(root, 'completion.json', { status: 'finished', rows: rows.length, at: new Date().toISOString() });
}

module.exports = { run };
if (require.main === module) run(path.resolve(process.argv[2])).then(() => process.exit(0)).catch(error => {
  console.error(error.stack); process.exit(1);
});
