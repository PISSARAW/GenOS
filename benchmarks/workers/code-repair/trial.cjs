'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { normalize } = require('../paired/answer.cjs');
const { shape } = require('../paired/cases.cjs');
const { judge } = require('../paired/judge.cjs');

const write = (directory, name, value) => fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2));

function campaign(directory) {
  const files = fs.readdirSync(directory).filter(name => /^native-campaign-\d+\.json$/.test(name));
  if (files.length !== 1) throw Error('Expected exactly one persisted mission campaign');
  const report = JSON.parse(fs.readFileSync(path.join(directory, files[0]), 'utf8'));
  const mission = report.results.find(row => row.kind === 'bounded_worker')?.result;
  if (!mission) throw Error('Missing native mission result');
  return mission;
}

async function run(input) {
  const { root, protocol, mode, seed } = input;
  const item = protocol.items[0];
  const runId = `${item.id}-s${seed}-${mode.id}`;
  const directory = path.join(root, runId);
  fs.mkdirSync(directory);
  process.env.GENOS_COMPLIANCE_CODE_ATTEMPTS = String(mode.attempts);
  process.env.GENOS_COMPLIANCE_CODE_SEED = String(seed);
  const started = performance.now();
  let response;
  try { response = await require('../paired/run.cjs').native({ ...input, item, directory }); }
  catch (error) { response = { label: 'unresolved', answer: null, error: error.message,
    cost: { complete: false, providerCalls: null, inputTokens: null, outputTokens: null } }; }
  const wallMs = performance.now() - started;
  const answer = normalize(shape(item), response.answer);
  const judgment = await judge({ item, answer, evidence: response.evidence });
  const mission = campaign(directory);
  const records = require('./trace.cjs').calls(require('../paired/evidence.cjs').directory(directory));
  const row = { runId, mode: mode.id, seed, caseId: item.id, workerKind: item.workerKind,
    label: response.label, answer, judgment, cost: response.cost, wallMs, error: response.error || null,
    effectiveBudgets: mission.codeCompletion?.tokenBudgets || null,
    nativeVerified: mission.passed === true && mission.codeCompletion?.verified === true
      && mission.codeCompletion?.nativeOracle?.accepted === true,
    repairAttempts: mission.codeCompletion?.repairAttempts || [],
    missionError: mission.error || null, missionStatus: mission.status, ...require('./trace.cjs').first(records) };
  write(directory, 'result.json', row);
  return row;
}

module.exports = { run, campaign };
