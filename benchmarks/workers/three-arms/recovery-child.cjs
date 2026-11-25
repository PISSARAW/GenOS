'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { LabelGate } = require('./gate.cjs');

function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const gate = new LabelGate(input.options);
  const answer = input.workspace ? JSON.parse(fs.readFileSync(path.join(input.workspace, 'candidate.json'), 'utf8')) : input.answer;
  try { process.stdout.write(JSON.stringify({ label: gate.label(input.modelLabel, answer) })); }
  finally { gate.close(); }
}

if (require.main === module) main();
module.exports = { main };
