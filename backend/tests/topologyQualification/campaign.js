'use strict';

const { prepare, planMission, catalog, settings, withDatabase } = require('./missions');
const { observe, validate, differences } = require('./observations');
const { missionFor } = require('./scenarios');
const fixtures = require('../fixtures/topology-missions-48.json');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '../../..');
const output = path.join(root, 'artifacts/topology-qualification', new Date().toISOString().replace(/[:.]/g, '-'));
const missing = 'qualification_capability_absent_from_catalog';
const rows = [];

function cases() {
  const tests = fixtures.filter(fixture => fixture.level <= 4).map(fixture => ({
    kind: 'level', level: fixture.level, mission: fixture.mission,
    topologyId: fixture.topology, variantId: fixture.expectedVariant
  }));
  assert.equal(tests.length, 32);
  for (const spec of catalog()) {
    const mission = missionFor(spec.topologyId, spec.variantId);
    for (const kind of ['explicit', 'control', 'automatic', 'negative']) tests.push({ ...spec, mission, kind });
  }
  assert.equal(tests.length, 428);
  return tests;
}

function requestFor(test) {
  const { topologyId, variantId, mission, kind } = test;
  const request = { topologyId, mission, ...settings(topologyId, variantId),
    successCriteria: ['Fournir une conclusion justifiée et vérifiable.'] };
  if (kind === 'control') request.variantId = test.baseline;
  if (kind === 'explicit' || kind === 'negative') request.variantId = variantId;
  if (kind === 'negative') request.capabilityRequirements = [missing];
  return request;
}

function checkPair(row, test) {
  const other = rows.at(-1);
  assert.equal(other.kind, 'explicit');
  assert.equal(other.status, 'pass', 'missing explicit plan for comparison');
  assert.equal(other.mission, row.mission);
  assert.equal(other.tokenBudget, row.tokenBudget);
  row.differences = differences(other, row);
  assert.equal(row.differences.length > 0, test.variantId !== test.baseline);
}

function rejectionProof(error, test, ctx) {
  if (test.kind !== 'negative') return null;
  if (error.code === 'MORPHOGENESIS_GENOME_CAPABILITY_MISSING') {
    return error.genomeAdmission?.missingCapabilities?.includes(missing) ? 'agentdna' : null;
  }
  if (test.topologyId !== 'a_team' || error.code !== 'MORPHOGENESIS_TOPOLOGY_INCOMPATIBLE') return null;
  const readiness = ctx?.autonomyPlan?.aTeam?.readiness;
  return readiness?.ready === false && readiness.uncoveredCapabilities?.includes(missing) ? 'team_readiness' : null;
}

async function attempt(db, test) {
  const request = requestFor(test);
  const expected = test.kind === 'control' ? test.baseline : test.variantId;
  const row = { ...test, expected, requested: request.variantId || null, status: 'fail',
    stage: 'prepare', launched: false, consumedTokens: null, closure: null, promoted: false };
  const start = performance.now();
  const cpu = process.cpuUsage();
  let ctx;
  try {
    ctx = await prepare(db, request);
    row.stage = 'plan';
    row.prepared = ctx.normalizedMission.morphology.variantId;
    await planMission(ctx);
    row.stage = 'validate';
    Object.assign(row, observe(ctx));
    assert.notEqual(test.kind, 'negative', 'missing capability accepted');
    validate(row, { topologyId: test.topologyId, variantId: expected });
    if (test.kind === 'control') checkPair(row, test);
    row.status = 'pass';
  } catch (error) {
    row.error = error.code || error.name;
    row.reason = error.message.slice(0, 300);
    row.selected ??= ctx?.morphogenesisPlan?.selectedVariant || ctx?.morphogenesisSelection?.selectedVariant;
    row.blockedBy = rejectionProof(error, test, ctx);
    if (row.blockedBy && row.selected === test.variantId) {
      row.missingCapability = missing;
      row.status = 'pass';
    }
  }
  const elapsed = process.cpuUsage(cpu);
  row.cpuMs = (elapsed.user + elapsed.system) / 1000;
  row.durationMs = Math.round(performance.now() - start);
  return row;
}

function summary() {
  const counts = {};
  for (const row of rows) {
    const group = counts[row.kind] ||= { pass: 0, fail: 0 };
    group[row.status]++;
  }
  const failures = rows.filter(r => r.status === 'fail').map(r => ({
    kind: r.kind, level: r.level, topology: r.topologyId, target: r.variantId, expected: r.expected,
    actual: r.effective || r.selected || r.prepared, error: r.error, reason: r.reason
  }));
  return { counts, failures, total: rows.length, durationMs: rows.reduce((sum, r) => sum + r.durationMs, 0) };
}

async function run(db) {
  const tests = cases();
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  fs.mkdirSync(output, { recursive: true });
  const file = path.join(output, 'cases.jsonl');
  console.log(output);
  for (const test of tests) {
    const row = await attempt(db, test);
    rows.push(row);
    fs.appendFileSync(file, JSON.stringify(row) + '\n');
    if (rows.length % 20 === 0) console.log(rows.length, JSON.stringify(summary().counts));
  }
  const sha256 = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const result = { head, sha256, scope: 'planning and admission only, no inference or promotion', ...summary() };
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result.counts));
  if (result.failures.length) process.exitCode = 1;
}

withDatabase(run).catch(error => { console.error(error); process.exitCode = 1; });
