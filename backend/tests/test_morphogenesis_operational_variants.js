'use strict';

const assert = require('node:assert/strict');
const { catalog, settings, prepare, planMission, withDatabase } = require('./topologyQualification/missions');
const { observe, validate, differences } = require('./topologyQualification/observations');

async function inspect(db, request) {
  const ctx = await prepare(db, request);
  await planMission(ctx);
  const row = observe(ctx);
  validate(row, request);
  return row;
}

async function pair(db, spec) {
  const { topologyId, variantId, baseline } = spec;
  const options = settings(topologyId, variantId);
  const row = await inspect(db, { topologyId, variantId, ...options });
  const control = await inspect(db, { topologyId, variantId: baseline, ...options });
  assert.equal(row.tokenBudget, control.tokenBudget);
  const delta = differences(row, control);
  assert.equal(delta.length > 0, variantId !== baseline, 'Unexpected differences ' + JSON.stringify(delta));
  return { delta, policy: row.policy };
}

async function run(db) {
  const all = catalog();
  assert.equal(all.length, 99);
  const failures = [];
  const policies = new Map();
  for (const spec of all) {
    const key = spec.topologyId + '/' + spec.variantId;
    try {
      const { delta, policy } = await pair(db, spec);
      const family = policies.get(spec.topologyId) || [];
      for (const other of family) assert.notDeepEqual(policy, other.policy, 'Identical policy to ' + other.key);
      family.push({ key, policy });
      policies.set(spec.topologyId, family);
      console.log(key, delta.join(',') || 'repeatable baseline');
    } catch (error) {
      console.error('ERROR', key, error.code, error.message);
      failures.push(key);
    }
  }
  assert.deepEqual(failures, []);
  console.log('99 operational plans paired with their controls: PASS');
}

withDatabase(run).catch(error => { console.error(error); process.exitCode = 1; });
