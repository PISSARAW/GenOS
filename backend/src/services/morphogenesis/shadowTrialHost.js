'use strict';

const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { isAbsolute } = require('node:path');

let authorized;

// Loaded by an operator before orchestration. No paths or credentials from the mission.
function authorizeManifest(file, expected) {
  if (!isAbsolute(file) || !/^sha256:[a-f0-9]{64}$/.test(expected)) throw new Error('Unpinned shadow manifest.');
  const bytes = readFileSync(file);
  if ('sha256:' + createHash('sha256').update(bytes).digest('hex') !== expected) {
    throw new Error('Shadow manifest digest mismatch.');
  }
  const manifest = JSON.parse(bytes.toString('utf8'));
  if (manifest.schema !== 'genos.morphogenesis.shadow-host/v1' || !manifest.scope?.missionId
    || manifest.config?.verifier?.environment || authorized) throw new Error('Invalid shadow manifest.');
  authorized = manifest;
}

function checkScope(scope, actual, mission) {
  for (const key of ['organizationId', 'projectId']) {
    if (actual[key] !== scope[key] || (mission[key] && mission[key] !== scope[key])) {
      throw new Error('Shadow trial tenant mismatch.');
    }
  }
}

async function bindRound(ctx) {
  const mission = ctx.normalizedMission;
  if (!authorized || authorized.scope.missionId !== mission.missionId) return mission;
  const { scope, config } = authorized;
  const actual = await require('../gvxMissionProvenance').requireAgentScope(ctx.db, ctx.agentId);
  checkScope(scope, actual, mission);
  require('./morphogenesisShadowTrial').registerShadowTrial(ctx.db, scope, config);
  authorized = undefined;
  return { ...mission, organizationId: actual.organizationId, projectId: actual.projectId };
}

module.exports = { authorizeManifest, bindRound };
