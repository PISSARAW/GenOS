'use strict';

async function resume(input) {
  const { db, context, run } = input;
  if (run.status !== 'COMPLETED' || !context.missionId) return null;
  if (run.execution?.runtimeMissionId !== context.missionId) {
    throw Object.assign(new Error('A completed TeamRun must name the actual native mission.'), {
      code: 'ATEAM_RUNTIME_MISSION_MISMATCH' });
  }
  const mission = await require('../missionIdentityService').get(db, context.missionId);
  if (mission?.status === 'completed') return null;
  return require('../publicTopologyCompletionService').complete({ db, context, mode: 'a_team',
    sessionId: run.teamRunId, members: run.members });
}

module.exports = { resume };
