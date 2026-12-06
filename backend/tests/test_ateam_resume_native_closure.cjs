'use strict';

const assert = require('node:assert/strict');
const identity = require('../src/services/missionIdentityService');
const completion = require('../src/services/publicTopologyCompletionService');
const { resume } = require('../src/services/aTeam/resumeNativeClosure');

async function main() {
  const saved = { get: identity.get, complete: completion.complete };
  let attempts = 0;
  const context = { missionId: 'actual-mission' };
  const run = { status: 'COMPLETED', teamRunId: 'team', members: [{ workerId: 'worker' }],
    execution: { runtimeMissionId: context.missionId } };
  const input = { db: {}, context, run };
  try {
    identity.get = async () => ({ status: 'active' });
    completion.complete = async request => {
      attempts += 1; assert.equal(request.sessionId, 'team'); assert.equal(request.members, run.members);
      throw new Error('native proof refused');
    };
    await assert.rejects(resume(input), /native proof refused/);
    assert.equal(attempts, 1);
    run.execution.runtimeMissionId = 'controller';
    await assert.rejects(resume(input), { code: 'ATEAM_RUNTIME_MISSION_MISMATCH' });
    assert.equal(attempts, 1);
    run.execution.runtimeMissionId = context.missionId;
    identity.get = async () => ({ status: 'completed' });
    assert.equal(await resume(input), null);
    run.status = 'FAILED'; identity.get = async () => { throw new Error('must not inspect failed run'); };
    assert.equal(await resume(input), null);
    console.log('Completed A-Team resumes only the native closure, propagates proof refusal and never reopens terminal missions: PASS');
  } finally { identity.get = saved.get; completion.complete = saved.complete; }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
