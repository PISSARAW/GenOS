'use strict';

const assert = require('node:assert/strict');
const supervisor = require('../bin/trinity-supervisor.cjs');
const detached = require('../src/services/trinityMissionSupervisor');
const completion = require('../src/services/publicTopologyCompletionService');
const { finishDispatch } = require('../bin/topologyTrinityHandler.cjs');

async function main() {
  const original = { supervise: supervisor.supervise, launch: detached.launch, complete: completion.complete };
  const calls = [];
  const db = {};
  const context = { orchestratorId: 'owner', missionId: 'mission', request: { background: false } };
  const input = { db, context, missionId: 'experiment', members: [{ workerId: 'world-1' }] };
  try {
    supervisor.supervise = async (configuration, suppliedDb) => {
      assert.equal(suppliedDb, db); assert.equal(configuration.missionId, 'experiment');
      calls.push('supervised'); return { promotion: { promoted: false } };
    };
    completion.complete = async request => {
      assert.equal(request.context.missionId, 'mission'); assert.equal(request.sessionId, 'experiment');
      calls.push('closed'); return { lifecycle: { status: 'completed' } };
    };
    await assert.rejects(finishDispatch(input), { code: 'TRINITY_PROMOTION_REQUIRED' });
    assert.deepEqual(calls, ['supervised']);
    supervisor.supervise = async () => { calls.push('supervised'); return { promotion: { promoted: true } }; };
    const accepted = await finishDispatch(input);
    assert.equal(accepted.lifecycle.status, 'completed');
    assert.deepEqual(calls, ['supervised', 'supervised', 'closed']);
    completion.complete = async () => { throw new Error('native closure refused'); };
    await assert.rejects(finishDispatch(input), /native closure refused/);
    context.request.background = true;
    detached.launch = () => ({ status: 'started' });
    assert.deepEqual(await finishDispatch(input), { status: 'started' });
    console.log('Foreground Trinity waits for native promotion and closure; refusals propagate; background stays asynchronous: PASS');
  } finally { Object.assign(supervisor, { supervise: original.supervise }); detached.launch = original.launch;
    completion.complete = original.complete; }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
