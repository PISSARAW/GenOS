'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { hash } = require('../paired/freeze.cjs');
const { summary } = require('./summary.cjs');

const write = (root, name, data) => fs.writeFileSync(path.join(root, name), JSON.stringify(data, null, 2));

async function run(root) {
  const protocol = JSON.parse(fs.readFileSync(path.join(root, 'protocol.json'), 'utf8'));
  const privateKey = fs.readFileSync(path.join(root, 'host/private-key.pem'), 'utf8');
  const verifierDigest = digest({ entry: hash(fs.readFileSync(path.join(__dirname, 'verifier-child.cjs'))),
    checks: hash(fs.readFileSync(path.join(__dirname, 'public-check.cjs'))), source: protocol.sourceDigest });
  write(root, 'verifier-identity.json', { verifierDigest, hostPublicKey: protocol.hostPublicKey });
  const rows = [];
  for (const [seedIndex, seed] of protocol.seeds.entries()) {
    for (const [conditionIndex, condition] of protocol.conditions.entries()) {
      for (const [index, item] of protocol.items.entries()) {
        const rotation = (index + seedIndex + conditionIndex) % 3;
        const arms = [...protocol.arms.slice(rotation), ...protocol.arms.slice(0, rotation)];
        for (const arm of arms) {
          const runId = `${item.id}-s${seed}-${condition}-${arm}`;
          const directory = path.join(root, runId);
          fs.mkdirSync(directory);
          console.log(JSON.stringify({ event: 'start', runId, at: new Date().toISOString() }));
          const row = await require('./trial.cjs').run({ protocol, item, seed, seedIndex, index,
            condition, arm, runId, directory, endpoint: protocol.endpoint, toolchain: protocol.toolchain,
            publicKey: protocol.hostPublicKey, privateKey, verifierDigest, hostRoot: path.join(root, 'host') });
          rows.push(row);
          fs.appendFileSync(path.join(root, 'results.jsonl'), JSON.stringify(row) + '\n');
          write(root, 'summary.json', summary(rows));
          console.log(JSON.stringify({ event: 'finish', runId, label: row.label,
            correct: row.judgment.correct, verifierCalls: row.verifierCalls, error: row.resourceFailure }));
        }
      }
    }
  }
  write(root, 'completion.json', { status: 'finished', rows: rows.length,
    expected: 20 * 3 * 2 * 3, at: new Date().toISOString() });
}

if (require.main === module) run(path.resolve(process.argv[2])).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});
module.exports = { run };
