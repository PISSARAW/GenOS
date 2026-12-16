'use strict';

const crypto = require('node:crypto');
Object.assign(process.env, {
  NODE_ENV: 'test', GENOS_DISABLE_DOTENV: '1', GENOS_TEST_MODE: '1', GENOS_DB_PATH: ':memory:',
  GENOS_AGENT_DNA: '1', GENOS_ADMIN_PASSWORD: crypto.randomBytes(24).toString('hex'),
  GENOS_GVX_LEDGER_HMAC_SECRET: crypto.randomBytes(32).toString('hex')
});

const database = require('../../src/db');
const helpers = require('../../bin/orchestratorMissionHelpers.cjs');
const { planMission } = require('../../src/services/agentRuntimeAdapter/missionPlanning');
const registry = require('../../src/services/morphogenesis/registry/topologyRegistry').createTopologyRegistry();
const { baselineFor } = require('../../src/services/morphogenesis/registry/variantIdentity');

const prompt = 'Build a React interface and an Express API with SQLite, CI and regression tests.';
const fitContext = { capabilities: ['stable-core', 'diversity', 'cloud-core', 'edge-symbionts',
  'cloud-proxy', 'persistent-memory', 'verified-trials', 'tool-sandbox', 'edge-sync', 'provenance-verification'],
  localEngineAvailable: true, immunePlaneAvailable: true, successionAvailable: true };

function catalog() {
  return registry.list().flatMap(topologyId => registry.variants.list(topologyId)
    .filter(id => id !== 'default').map(variantId => ({ topologyId, variantId, baseline: baselineFor(topologyId) })));
}

function teamSettings(variant) {
  const team = teamId => ({ teamId, members: [1, 2].map(n => ({ memberId: teamId + n })) });
  return {
    matrix_team: { decisionAuthorities: [{ decisionType: 'schema', functionalOwnerId: 'api', productOwnerId: 'front' }] },
    tiger_team: { urgentMandate: { scope: 'API', timeboxMinutes: 45, stopCriteria: ['tests pass'] } },
    incident_command: { incidentRoles: { commander: 'frontend', operations: 'backend', planning: 'quality', logistics: 'data' },
      sitrepIntervalMinutes: 10, operationalObjectives: ['Restore API'] },
    relay_team: { handoffSummary: 'API schema to review', evidenceRefs: ['backend/tests/topologyQualification/missions.js'] },
    multiteam: { teams: [team('front'), team('api')], interTeamContracts: [{ contractId: 'schema',
      fromTeamId: 'api', toTeamId: 'front', provides: ['schema'], acceptanceCriteria: ['schema validated'] }] }
  }[variant] || {};
}

function communitySettings(variant) {
  if (variant === 'forecasting_crowd') return { questionType: 'PROBABILISTIC' };
  if (variant !== 'representative_community') return {};
  return { memberCandidates: Array.from({ length: 12 }, (_, i) => ({
    memberId: 'candidate-' + i, stratum: ['api', 'front'][i % 2], sourceFamily: 'sample-' + i
  })) };
}

function sharedState() {
  return { configuration: {
    fields: { state: { dataType: 'MAP', consistencyZone: 'SERIALIZABLE', ownerDomain: 'workers' } },
    regions: ['a', 'b'].map((regionId, i) => ({ regionId, members: ['worker:' + (i + 1)],
      localFields: [regionId + '.notes'] })),
    sharedContracts: [{ path: 'contract.release', dataType: 'LWW_REGISTER' }],
    nuclei: [{ nucleusId: 'editor', principalId: 'test-editor', kind: 'human' },
      { nucleusId: 'agent', principalId: 'worker:1', kind: 'llm_worker' }]
  } };
}

function settings(topology, variant) {
  if (topology === 'holobionte') return { fitContext, configuration: fitContext };
  if (topology === 'syncytium') return sharedState();
  if (topology === 'biocenose') return communitySettings(variant);
  if (topology === 'a_team') return teamSettings(variant);
  if (topology !== 'trinity') return {};
  return {
    factorial: { trinityModels: ['ollama://qwen2.5-coder:7b', 'ollama://llama3.1:8b'] },
    heterogeneous: { trinityModels: ['ollama://qwen2.5-coder:7b', 'ollama://llama3.1:8b', 'ollama://deepseek-coder-v2:latest'] },
    jury: { trinityJury: { enabled: true, modelUris: ['judge-a', 'judge-b'], maxCostUsd: 1 } },
    adaptive: { trinityAdaptiveBudget: { poolTokens: 300, minimumTokens: 10 } },
    exploratory: { trinityQD: { replicaBudget: 3, tokensPerReplica: 100 } }
  }[variant] || {};
}

async function prepare(db, spec) {
  const id = 'qualification-' + crypto.randomUUID();
  const request = { mission: prompt, executionBudget: { tokens: 300000 }, executor: 'codex', provider: 'codex',
    successCriteria: ['The React app calls the Express API and tests pass.'], ...spec };
  const options = { db, enhancedPrompt: request.mission, id, request, policyRequest: request,
    allowFileEdits: false, allowedCommands: [] };
  const prepared = await helpers.prepareMission(options);
  const normalizedMission = await helpers.startOrchestratorMission({ ...options, ...prepared,
    runtime: { startMission: mission => mission } });
  return { db, agentId: id, normalizedMission, contractRecord: prepared.strategyContract,
    dispatchedAgent: await db.get('SELECT * FROM agents WHERE id=?', id) };
}

async function withDatabase(run) {
  const db = await database.getDatabase(':memory:');
  try { return await run(db); }
  finally {
    await require('../../src/services/garageRuntimeService').stop(db);
    await database.closeDatabase();
  }
}

module.exports = { prepare, planMission, catalog, settings, withDatabase, prompt };
