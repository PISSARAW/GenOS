'use strict';

const assert = require('node:assert/strict');
const launcher = require('../src/services/topology/workerLauncher.cjs');
const modulePath = require.resolve('../src/services/topology/biologicalMemberDispatcherCore.cjs');

async function main() {
  const original = launcher.launchWorker;
  const visited = [];
  let active = 0;
  let peak = 0;
  launcher.launchWorker = async ({ member }) => {
    active += 1; peak = Math.max(peak, active); visited.push(member.role);
    await new Promise(resolve => setImmediate(resolve));
    active -= 1;
    if (member.role === 'failing') throw new Error('bounded launch failure');
    return member;
  };
  delete require.cache[modulePath];
  try {
    const core = require(modulePath);
    const context = { request: { workerConcurrency: 1 } };
    const selected = ['first', 'failing', 'last'].map(role => ({ role }));
    const result = await core.dispatchBiologicalMembersCore({ context, mode: 'biome', selected, waves: true });
    assert.equal(peak, 1);
    assert.deepEqual(visited, ['first', 'failing', 'last']);
    assert.deepEqual(result.map(member => member.role), ['first', 'last']);
    assert.equal(context.dispatchFailures[0].role, 'failing');
    assert.equal(core.selectMembers(selected, 1, 1).length, 3);
    const invalid = { request: { workerConcurrency: 0 } };
    await assert.rejects(core.dispatchBiologicalMembersCore({ context: invalid, selected, waves: true }),
      { code: 'BIOLOGICAL_WORKER_CONCURRENCY_INVALID' });
    visited.length = 0; peak = 0;
    await assert.rejects(require('../src/services/aTeam/execution/initialWorkerLaunch').launch({
      context, members: selected, launchWorker: launcher.launchWorker
    }), /bounded launch failure/);
    assert.equal(peak, 1);
    assert.deepEqual(visited, ['first', 'failing'], 'A-Team preserves the failure before launching the next serial worker.');
    console.log('Bounded serial waves retain all workers and failures; invalid width refused: PASS');
  } finally { launcher.launchWorker = original; delete require.cache[modulePath]; }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
