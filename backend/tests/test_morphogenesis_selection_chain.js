'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
Object.assign(process.env, {
  NODE_ENV: 'test', GENOS_DISABLE_DOTENV: '1', GENOS_TEST_MODE: '1', GENOS_DB_PATH: ':memory:',
  GENOS_AGENT_DNA: '1', GENOS_ADMIN_PASSWORD: crypto.randomBytes(24).toString('hex'),
  GENOS_GVX_LEDGER_HMAC_SECRET: crypto.randomBytes(32).toString('hex')
});

const database = require('../src/db');
const helpers = require('../bin/orchestratorMissionHelpers.cjs');
const { planMission } = require('../src/services/agentRuntimeAdapter/missionPlanning');
const { buildMissionMorphogenesisInput } = require('../src/services/agentRuntimeAdapter/missionMorphogenesis');
const { loadMissionGenomeContext } = require('../src/services/morphogenesis/morphogenesisGenomeContext');
const { planMorphogenesis } = require('../src/services/morphogenesis/morphogenesisPlannerService');
const { MorphogenesisRuntime } = require('../src/services/morphogenesis/morphogenesisRuntime');
const registry = require('../src/services/morphogenesis/registry/topologyRegistry').createTopologyRegistry();
const runtime = new MorphogenesisRuntime();
const prompt = 'Build a React interface and an Express API.';
const samples = { biome: 'resource', rhizome: 'resilient', biocenose: 'argumentation_community',
  syncytium: 'code', holobionte: 'adaptive-microbiome', metapopulation: 'conservative',
  a_team: 'pipeline', trinity: 'controlled' };

function selection(plan) {
  const graph = plan?.morphologyPatch?.graph;
  const root = graph?.nodes.find(node => node.nodeId === graph.rootNodeId);
  return { topology: plan?.selectedTopology, variant: plan?.selectedVariant, graph: root?.variant,
    admission: plan?.genomeAdmission?.status };
}

async function checkVariant(context, topologyId, variantId) {
  const morphology = await runtime.prepareMorphology({}, { topologyId, variantId, mission: prompt });
  const normalizedMission = { prompt, morphology, userTopologyRequested: true, executionBudget: { tokens: 100000 } };
  const input = buildMissionMorphogenesisInput({ ...context, normalizedMission });
  const plan = planMorphogenesis(input);
  const trace = { topologyId, variantId, prepared: morphology.variantId, ...selection(plan) };
  assert.equal(trace.prepared, variantId);
  return trace;
}

async function checkCatalog(context) {
  const traces = [];
  for (const topology of registry.list()) {
    for (const variant of registry.variants.list(topology).filter(id => id !== 'default')) {
      traces.push(await checkVariant(context, topology, variant));
    }
  }
  assert.equal(traces.length, 99);
  const lost = traces.filter(t => t.topology !== t.topologyId || t.variant !== t.variantId || t.graph !== t.variantId);
  console.log('catalog', { tested: traces.length, lost: lost.length, sample: lost[0] });
  return lost.length;
}

async function missionContext(db, topologyId, variantId) {
  const id = 'selection-' + topologyId + '-' + (variantId || 'auto');
  const request = { mission: prompt, topologyId, variantId, executionBudget: { tokens: 100000 },
    executor: 'codex', provider: 'codex', successCriteria: ['The React app calls the Express API and tests pass.'] };
  if (topologyId === 'holobionte') {
    request.fitContext = { capabilities: ['stable-core', 'diversity'], immunePlaneAvailable: true };
    request.configuration = request.fitContext;
  }
  const options = { db, enhancedPrompt: prompt, id, request, policyRequest: request,
    allowFileEdits: false, allowedCommands: [] };
  const prepared = await helpers.prepareMission(options);
  // Stop before worker launch, retaining the actual CLI mission and both planning phases.
  const normalizedMission = await helpers.startOrchestratorMission({ ...options, ...prepared,
    runtime: { startMission: mission => mission } });
  return { db, agentId: id, normalizedMission, contractRecord: prepared.strategyContract,
    dispatchedAgent: await db.get('SELECT * FROM agents WHERE id=?', id) };
}

async function traceMission(db, topology, variant) {
  const ctx = await missionContext(db, topology, variant);
  let error;
  try { await planMission(ctx); }
  catch (failure) { error = failure.code || failure.message; }
  const plan = ctx.morphogenesisPlan;
  const team = ctx.autonomyPlan?.aTeam;
  const workers = ctx.autonomyPlan?.dispatchWorkers || [];
  return { topology, variant, prepared: ctx.normalizedMission.morphology.variantId,
    seed: selection(ctx.morphogenesisSelection), team: team?.activated, policy: team?.executionPolicy?.variant,
    final: selection(plan), workers: workers.length,
    bound: workers.filter(worker => worker.genomeBinding?.contentHash && worker.genomeRef).length, error };
}

function checkMission(trace) {
  const { topology, variant, prepared, seed, final, team, policy } = trace;
  assert.equal(trace.error, undefined);
  assert.equal(seed.topology, topology);
  assert.equal(final.topology, topology);
  assert.equal(final.variant, variant || prepared);
  assert.notEqual(final.variant, 'default');
  assert.equal(final.graph, final.variant);
  assert.ok(trace.workers > 0);
  assert.equal(final.admission, 'planned');
  assert.equal(trace.bound, trace.workers);
  if (topology !== 'a_team') assert.equal(team, false);
  if (topology === 'a_team' && variant) assert.equal(policy, variant);
}

async function run(db) {
  const genomes = await loadMissionGenomeContext({ db, normalizedMission: {} });
  assert.equal(genomes.status, 'ready');
  assert.ok(genomes.eligible.length > 0);
  assert.deepEqual(registry.list().sort(), Object.keys(samples).sort());
  const lost = await checkCatalog({ db, agentId: 'selection', morphogenesisGenomeContext: genomes });
  const failed = [];
  for (const [topology, variant] of Object.entries(samples)) {
    for (const choice of [undefined, variant]) {
      const trace = await traceMission(db, topology, choice);
      console.log(JSON.stringify(trace));
      try { checkMission(trace); }
      catch (error) { failed.push([topology, choice, error.message]); }
    }
  }
  const automatic = await traceMission(db, undefined, undefined);
  console.log('automatic', automatic);
  assert.equal(automatic.error, undefined);
  assert.equal(automatic.final.topology, 'a_team');
  assert.equal(automatic.final.variant, automatic.policy);
  assert.equal(automatic.final.graph, automatic.policy);
  assert.ok(automatic.bound > 0 && automatic.bound === automatic.workers);
  assert.deepEqual({ lost, failed }, { lost: 0, failed: [] });
}

async function main() {
  const db = await database.getDatabase(':memory:');
  try { await run(db); }
  finally {
    await require('../src/services/garageRuntimeService').stop(db);
    await database.closeDatabase();
  }
}

main().then(() => console.log('Morphogenesis selection chain: PASS'))
  .catch(error => { console.error(error); process.exitCode = 1; });
