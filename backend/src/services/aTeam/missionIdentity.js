'use strict';

function runtimeMissionId(run) {
  return run?.execution?.runtimeMissionId || run?.missionId || null;
}

module.exports = { runtimeMissionId };
