'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/realWorkerFixture.cjs');
const identity = require('../src/services/missionIdentityService');

function procedure(values) {
  return { version: 1, methodId: 'scoped_procedure', parameters: { procedure: {
    version: 1, methodId: 'subset_sum', parameters: { values, target: 5 }
  } } };
}

async function main() {
  const value = await fixture.fixture({ 'input.txt': 'Recover a failed bounded computation.' });
  const missionId = 'shared-worker-recovery';
  const orchestratorId = 'mcp_orchestrator_real_test';
  try {
    await require('../bin/directWorkerMissionInitialization.cjs').initializeDirectWorkerMission({
      db: value.db, missionId, orchestratorId, task: 'Recover bounded work.',
      request: { workspaceId: 'proof-ws', workspaceRoot: value.workspace }
    }, { initializeMission: require('../bin/orchestratorMissionInitialization.cjs').initializeMission,
      missionIdentity: identity });
    const failed = await fixture.dispatch(value, { processTimeoutMs: 240000, payload: {
      missionId, workerId: 'recovery-failed', methodContract: procedure('invalid-values')
    } });
    assert.notEqual(failed.code, 0, failed.stdout + failed.stderr);
    const held = await identity.get(value.db, missionId);
    assert.equal(held.status, 'active', failed.stderr);
    assert.equal(held.orchestratorAgentId, orchestratorId);
    const recovered = await fixture.dispatch(value, { processTimeoutMs: 240000, payload: {
      missionId, workerId: 'recovery-successor', methodContract: procedure([2, 3, 7])
    } });
    assert.equal(recovered.code, 0, recovered.stdout + recovered.stderr);
    assert.equal((await identity.get(value.db, missionId)).status, 'active',
      'A successful child also leaves the mission decision to its owner.');
    const row = await value.db.get(`SELECT run_id FROM biological_worker_bindings
      WHERE mission_id=? AND agent_id=? ORDER BY rowid DESC LIMIT 1`, missionId, 'recovery-successor');
    const receipt = await require('../src/services/biologicalWorkerStore').receipt(value.db, row.run_id);
    assert.equal(receipt.result.verified, true);
    assert.equal(receipt.semanticVerification.accepted, true);
    await identity.setStatus(value.db, missionId, 'failed');
    await assert.rejects(identity.attachOrchestrator(value.db, { missionId, agentId: orchestratorId }),
      { code: 'MISSION_TERMINAL' });
    console.log('Failed child preserves active owner; native verified successor runs; terminal mission stays closed: PASS');
  } finally { await fixture.close(value); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
