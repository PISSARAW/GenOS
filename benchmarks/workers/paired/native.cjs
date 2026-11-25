'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { project } = require('./project.cjs');

function retainCampaigns(directory) {
  const processes = require('node:child_process');
  const original = processes.spawnSync;
  let number = 0;
  processes.spawnSync = function recorded(command, args, options) {
    const result = original(command, args, options);
    if (!args?.[0]?.endsWith('run_worker_qualification_campaign.cjs')) return result;
    number += 1;
    const output = { command, args, status: result.status, error: result.error?.message,
      stdout: result.stdout, stderr: result.stderr };
    fs.writeFileSync(path.join(directory, `native-campaign-${number}-process.json`), JSON.stringify(output, null, 2));
    if (fs.existsSync(args[1])) fs.copyFileSync(args[1], path.join(directory, `native-campaign-${number}.json`));
    return result;
  };
}

async function main() {
  const directory = path.resolve(process.argv[2]);
  const item = JSON.parse(fs.readFileSync(path.join(directory, 'input.json'), 'utf8'));
  retainCampaigns(directory);
  let execution;
  try { execution = await require('../genos-adapter.cjs').runCase(item); }
  catch (error) { execution = { status: 'failed', reason: error.message, stack: error.stack }; }
  fs.writeFileSync(path.join(directory, 'execution.json'), JSON.stringify(execution, null, 2));
  const label = { executed: 'success', failed: 'failure', unavailable: 'unresolved' }[execution.status] || 'unresolved';
  const report = { label, answer: project(item, execution), evidence: execution,
    scope: 'native benchmark adapter; persisted runtime for bounded-code and subgraph-delegation' };
  fs.writeFileSync(path.join(directory, 'response.json'), JSON.stringify(report, null, 2));
}

if (require.main === module) main().then(() => process.exit(0)).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});

module.exports = { main };
