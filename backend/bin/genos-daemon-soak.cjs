'use strict';

const fs = require('node:fs');
const { run } = require('../src/services/daemon/evaluation/operationalCampaign');

async function main() {
  if (!process.argv[2]) throw new Error('Usage: node backend/bin/genos-daemon-soak.cjs CONFIG.json');
  const result = await run(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
  console.log(JSON.stringify({ directory: result.directory, status: result.report.status,
    samples: result.report.samples.length, failures: result.report.failures.length }));
  process.exitCode = ['QUALIFIED_BOUNDED', 'SMOKE_ONLY'].includes(result.report.status) ? 0 : 1;
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
