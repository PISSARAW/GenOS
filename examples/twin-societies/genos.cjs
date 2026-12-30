'use strict';
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const world = require('./world.cjs');
const model = require('./model.cjs');
const dna = require('./dna.cjs');
const mem = require('./memory.cjs');
const nce = require('./nce.cjs');
const topology = require('./topologies.cjs');
const curiosity = require('./curiosity.cjs');
const evolution = require('./evolution.cjs');
const social = require('./social-topology.cjs');
const root = path.resolve(__dirname, '../..');
const biome = require('../../backend/src/services/biomeCoordinationService');
const { open } = require('../../backend/src/db/sqliteDriver');
const CAPABILITY = 'society.action';
const PROVIDER = 'local-society';

function populationFor(snapshot, id) {
  return snapshot.populations.find(p => p.individuals.some(i => i.individualId === id));
}
function individualFor(snapshot, id) {
  return populationFor(snapshot, id)?.individuals.find(i => i.individualId === id);
}
function genomeContext(individual) {
  const { decoded, phenotype } = dna.validateGenome(individual);
  return {
    format: decoded.format, contentHash: decoded.contentHash, role: phenotype.role,
    objective: phenotype.prompt, trait: phenotype.trait, inheritedStrategy: phenotype.strategy,
    expressedStrategy: individual.phenotype.strategy, status: decoded.meta.status
  };
}
function createContext(snapshot, obs, rosterIds) {
  const individual = individualFor(snapshot, obs.person.id);
  const genome = genomeContext(individual);
  const memory = mem.recall(snapshot, obs);
  const culture = nce.contextFor({ snapshot, agentId: obs.person.id });
  const morphology = topology.prepare(obs);
  const curiosityState = curiosity.prepare(snapshot, obs);
  const cognitive = evolution.prepare({ snapshot, obs });
  const socialState = social.prepare(obs, rosterIds);
  const context = {
    inheritedGenome: { role: genome.role, objective: genome.objective, trait: genome.trait,
      strategy: genome.expressedStrategy },
    verifiedDecisions: memory.entries.map(e => ({ id: e.id, choice: e.choice, message: e.message, proof: e.proof })),
    adaptiveExperience: culture.adaptiveExperience, culturalAcquisitions: culture.culturalAcquisitions,
    ...morphology.context, ...cognitive.context, ...socialState.context, curiosity: curiosityState.scores
  };
  const concepts = { dna: genome, memory, culture, curiosity: curiosityState, morphology: morphology.receipt, evolution: cognitive.receipt, social: socialState.receipt,
    contextDigest: world.hash(context) };
  return { context, concepts };
}
function buildEnvironment(budget) {
  return { opportunities: [{ id: 'society', descriptor: 'Décisions autonomes dans un environnement fermé',
    requiredCapabilities: [CAPABILITY], opportunityScore: 1, evidenceRefs: ['world:initial-state'],
    resourceProfile: { tokens: { minimum: model.RESERVED, preferred: budget, maximum: budget } } }] };
}
function authorized(prepared, request) {
  return request.providerId === PROVIDER && request.capability === CAPABILITY && prepared.has(request.executionId);
}
function makeExecutor(decide) {
  return async request => {
    const { obs, context, concepts } = request.input;
    const result = await decide(obs, context, request.signal);
    const auth = topology.authorize(obs, result.output);
    const output = { agent: request.individualId, observationHash: world.hash(obs), decision: result.output,
      concepts: { ...concepts, governance: auth.receipt }, evolution: concepts.evolution,
      telemetry: { model: result.model, tokens: result.tokens, latencyMs: result.latencyMs } };
    return { output, consumed: { tokens: result.tokens } };
  };
}
function checkDecision(input, proof) {
  const output = proof.output;
  if (!input || output?.agent !== input.obs.person.id) return false;
  if (output.observationHash !== world.hash(input.obs)) return false;
  if (output.concepts?.contextDigest !== world.hash(input.context)) return false;
  if (!world.validDecision(input.obs, output.decision)) return false;
  const auth = topology.authorize(input.obs, output.decision);
  return auth.allowed && output.concepts.governance?.allowed === true &&
    output.concepts.governance.provenanceHash === auth.receipt.provenanceHash;
}
function makeVerifier(prepared) {
  return async proof => {
    const input = prepared.get(proof.executionId);
    const verified = checkDecision(input, proof);
    return { sessionId: proof.sessionId, executionId: proof.executionId, outputDigest: proof.outputDigest,
      verified, evidenceRefs: verified ? [`world:validated:${proof.executionId}:${world.hash(input.obs)}`] : [] };
  };
}
function runtimeOptions(config) {
  const { db, budget, rounds, prepared, decide } = config;
  return { db, variant: 'resource', maxTicks: rounds + 2, executionTimeoutMs: 190000,
    environment: buildEnvironment(budget),
    authorizeExecution: async ({ request }) => authorized(prepared, request),
    executors: { [PROVIDER]: makeExecutor(decide) }, verifyExecution: makeVerifier(prepared) };
}
async function initializeRuntime(config) {
  const { restoreId, options, agents, budget } = config;
  if (restoreId) {
    const runtime = await biome.BiomeRuntime.restore(restoreId, 'resource', options.db);
    runtime.options = options;
    return runtime;
  }
  const runtime = await biome.BiomeRuntime.create('Twin Societies V2: bounded virtual autonomy (no collective mission)', options);
  const individuals = agents.map(a => dna.createIndividual(a, 'twin-societies-native-v2'));
  await runtime.step({ totalBudget: budget, resources: { tokens: budget }, reserveRatio: 0, individuals });
  return runtime;
}
function checkResidents(snapshot, agents) {
  for (const agent of agents) {
    const individual = individualFor(snapshot, agent.id);
    if (!individual) throw Error(`Missing GenOS inhabitant ${agent.id}`);
    dna.validateGenome(individual);
  }
}
function receiptResult(result, sessionId) {
  const receipt = result.execution || result;
  const telemetry = receipt.output?.telemetry;
  const accepted = receipt.status === 'verified';
  return { accepted, decision: accepted ? receipt.output.decision : null,
    model: telemetry?.model || null, tokens: receipt.consumed?.tokens || 0,
    reportedTokens: telemetry?.tokens ?? null, latencyMs: telemetry?.latencyMs || 0,
    concepts: receipt.output?.concepts || null,
    receipt: { sessionId, executionId: receipt.executionId, status: receipt.status,
      outputDigest: receipt.outputDigest, evidenceRefs: receipt.evidenceRefs, consumed: receipt.consumed },
    error: receipt.error || null };
}
async function executeTurn(controller, obs) {
  const { runtime, options, prepared } = controller;
  const snapshot = await biome.sessionSnapshot(runtime.sessionId, options);
  const population = populationFor(snapshot, obs.person.id);
  const individual = individualFor(snapshot, obs.person.id);
  if (!individual || individual.status !== 'active') return { accepted: false, error: 'GenOS individual inactive', tokens: 0 };
  const executionId = `r${obs.round}-${obs.person.id}`;
  const { context, concepts } = createContext(snapshot, obs, controller.rosterIds);
  prepared.set(executionId, { obs, context });
  try {
    const request = { executionId, populationId: population.populationId, individualId: obs.person.id,
      providerId: PROVIDER, capability: CAPABILITY, resources: { tokens: model.RESERVED }, input: { obs, context, concepts } };
    return receiptResult(await biome.executeSessionWork(runtime.sessionId, request, options), runtime.sessionId);
  } finally { prepared.delete(executionId); }
}
function worldResult(record, snapshot, effects) {
  const population = populationFor(snapshot, record.agent);
  return { id: `world-result:${record.round}:${record.agent}`, populationId: population.populationId,
    individualId: record.agent, productivity: 1,
    evidenceRefs: [`world:applied:${record.round}:${record.agent}:${world.hash(record)}`],
    artifact: { agent: record.agent, outcome: record.detail, worldEffect: record.effect,
      culturalEvent: effects.culturalEvents[record.receipt.executionId] || null,
      evolutionEvent: effects.evolutionEvents[record.receipt.executionId] || null,
      topologyOutcome: record.concepts?.morphology ? topology.outcome(record.concepts.morphology, record) : null } };
}
function isAccepted(record) { return record.receipt?.status === 'verified' && record.valid; }
async function feedback(controller, input) {
  const { runtime, options } = controller;
  const snapshot = await biome.sessionSnapshot(runtime.sessionId, options);
  const nativeEffects = await nce.feedback({ ...input, snapshot });
  const genetic = evolution.feedback({ ...input, snapshot });
  const effects = { ...nativeEffects, ...genetic };
  const populationResults = input.records.filter(isAccepted)
    .map(r => worldResult(r, snapshot, effects));
  const result = await runtime.step({ populationResults, populationCommands: nativeEffects.populationCommands });
  const after = await biome.sessionSnapshot(runtime.sessionId, options);
  return { tick: result.tick, revision: result.revision, measurements: result.measurements,
    stopCondition: result.stopCondition, concepts: {
      adaptationCount: result.actions.filter(a => a.type === 'PHENOTYPE_ADAPTED' && a.status === 'applied').length,
      culturalEvents: Object.values(nativeEffects.culturalEvents),
      cognitiveMutations: Object.values(genetic.evolutionEvents),
      actualAdaptations: nativeEffects.populationCommands.length ? after.ecologicalState.phenotypeAdaptations?.slice(-nativeEffects.populationCommands.length) || [] : []
    } };
}
async function create(config) {
  const { agents, rounds, dbPath, decide = model.decide, restoreId = null } = config;
  const db = await open({ filename: dbPath });
  try {
    const prepared = new Map();
    const budget = agents.length * rounds * model.RESERVED;
    const options = runtimeOptions({ db, rounds, budget, decide, prepared });
    const runtime = await initializeRuntime({ restoreId, options, agents, budget });
    checkResidents(await biome.sessionSnapshot(runtime.sessionId, options), agents);
    const controller = { runtime, options, prepared, rosterIds: agents.map(a => a.id) };
    return { sessionId: runtime.sessionId,
      commit: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      decide: obs => executeTurn(controller, obs), feedback: input => feedback(controller, input),
      snapshot: () => biome.sessionSnapshot(runtime.sessionId, options),
      backup: file => db.getDatabaseInstance().backup(file), close: () => db.close() };
  } catch (error) { await db.close(); throw error; }
}
module.exports = { create, createContext };
