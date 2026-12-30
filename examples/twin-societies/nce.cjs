'use strict';
// World-facing adapter for the native Biome phenotype adaptation and NCE
// cultural transmission mechanisms. No artificial objectives, reward, action
// filtering, external tools or claims of cognitive/generalization improvement.
const w = require('./world.cjs');
const culture = require('../../backend/src/services/culturalTransmissionService');

const core = ['round','agent','name','choice','valid','detail','message','effect'];
const member = (snapshot,id) => snapshot.populations.find(p => p.individuals.some(i => i.individualId === id));
const inhabitant = (world,id) => world.agents.find(a => a.id === id);
const has = (agent,fact) => Boolean(agent?.knowledge.includes(fact));
const recordKey = record => record.receipt?.executionId;

function matchesDecision(actual, record, observation) {
  return actual.output?.observationHash === w.hash(observation) &&
    actual.output?.decision?.choice === record.choice &&
    actual.output?.decision?.message === record.message;
}

function verified(snapshot, record, observation) {
  const receipt = record.receipt;
  const actual = snapshot.ecologicalState?.runtime?.executions?.[receipt?.executionId];
  return record.valid && receipt?.status === 'verified' && actual?.status === 'verified' &&
    receipt.sessionId === snapshot.sessionId && actual.individualId === record.agent &&
    actual.outputDigest === receipt.outputDigest && matchesDecision(actual,record,observation) &&
    Array.isArray(actual.evidenceRefs) && actual.evidenceRefs.length > 0;
}

function culturalCandidate(state, record) {
  const [kind, arg, factArg] = (record.choice || '').split(':');
  if (kind === 'teach') return {mode:'teaching',source:record.agent,target:arg,fact:factArg};
  if (kind === 'study') {
    const source = state.book.find(b => b.fact === arg)?.author;
    if (source) return {mode:'artifact_use',source,target:record.agent,fact:arg};
  }
  return null;
}

function applyRecorded(state, record) {
  const info = Object.fromEntries(Object.entries(record).filter(([key]) => !core.includes(key)));
  const decision = record.valid ? {choice:record.choice,message:record.message} : null;
  const replay = w.apply(state,record.agent,{decision,info});
  if (core.some(key => replay[key] !== record[key])) throw Error('NCE world replay diverged at '+record.round+':'+record.agent);
  return replay;
}

async function measureTransfer(state, record, {candidate,evidenceRefs}) {
  const {source,target,fact,mode} = candidate;
  if (!fact || !inhabitant(state,source) || !inhabitant(state,target) || has(inhabitant(state,target),fact)) return null;
  // Source is an actual author or teacher in the world; the artifact models a
  // factual observation, not an asserted skill gain or invented capability.
  const sourceProof = mode === 'teaching'
    ? inhabitant(state,source).discoveries.includes(fact) || has(inhabitant(state,source),fact)
    : state.book.some(b => b.author === source && b.fact === fact);
  if (!sourceProof) return null;
  const artifact = culture.createCulturalArtifact({agentId:source,type:'world-fact',content:{fact},
    provenance:{createdBy:source,evidenceRefs},quality:1});
  const transmission = culture.createTransmission({sourceAgentId:source,targetAgentId:target,
    artifactId:artifact.id,mode,context:{fact,evidenceRefs},cost:0});
  const measurement = await culture.measureCulturalTransfer({
    benchmarkBefore: () => Number(has(inhabitant(state,target),fact)),
    // The integration is the deterministic, authorized world action replay,
    // not adding an extra world action or manually injecting a knowledge item.
    integrateArtifact: () => {
      applyRecorded(state,record);
      return {worldAction:record.choice,recordHash:w.hash(record),evidenceRefs};
    },
    benchmarkAfter: () => Number(has(inhabitant(state,target),fact))
  });
  return {schema:'twin-societies.culture.v1',artifact,transmission:{...transmission,
    status:measurement.delta === 1 ? 'transmitted':'failed',outcome:{before:measurement.before,after:measurement.after}},
    measurement,scope:'observed world fact acquisition; not independent cognitive proficiency or generalization'};
}

function adaptCommand(snapshot,id,{strategy,evidenceRefs}) {
  const population = member(snapshot,id);
  if (!population) throw Error('Unknown GenOS inhabitant '+id);
  return {type:'adapt',populationId:population.populationId,individualId:id,
    patch:{strategy},evidenceRefs};
}

function prepareReplay({world,beforeWorld,records,snapshot}) {
  if (!beforeWorld || !world || !snapshot || !Array.isArray(records)) throw Error('NCE requires before/after world and native snapshot');
  const state = structuredClone(beforeWorld);
  if (state.round === world.round-1) w.startRound(state);
  if (state.round !== world.round || records.some(r=>r.round !== world.round)) throw Error('NCE round mismatch');
  return state;
}

function evidenceFor(snapshot, record) {
  return [...new Set([...snapshot.ecologicalState.runtime.executions[recordKey(record)].evidenceRefs,
    'world:applied:'+record.round+':'+record.agent+':'+w.hash(record)])];
}

function experienceFor(state, record) {
  const current = inhabitant(state,record.agent);
  if (record.choice === 'explore' && current.discoveries.includes(current.location)) {
    return 'Exploration vérifiée du lieu : '+current.location+'.';
  }
  if (record.choice === 'craft' && current.tool) return 'Fabrication vérifiée d’un outil en bois.';
  return null;
}

function recordExperience(state, record, {snapshot,evidenceRefs,event,candidate,result}) {
  if (event?.measurement.delta === 1) {
    result.culturalEvents[recordKey(record)] = event;
    const strategy = 'Fait acquis par '+(candidate.mode==='teaching'?'enseignement':'lecture')+' : '+candidate.fact+'. Acquisition vérifiée dans le monde.';
    result.populationCommands.push(adaptCommand(snapshot,candidate.target,{strategy,evidenceRefs}));
  } else {
    const strategy = experienceFor(state,record);
    if (strategy) result.populationCommands.push(adaptCommand(snapshot,record.agent,{strategy,evidenceRefs}));
  }
}

async function processRecord(state, record, {snapshot,persistedIds,result}) {
  const obs = w.observation(state,inhabitant(state,record.agent));
  const isVerified = verified(snapshot,record,obs) && !persistedIds.has('world-result:'+record.round+':'+record.agent);
  const evidenceRefs = isVerified ? evidenceFor(snapshot,record) : [];
  const candidate = isVerified ? culturalCandidate(state,record) : null;
  const event = candidate ? await measureTransfer(state,record,{candidate,evidenceRefs}) : null;
  if (!event) applyRecorded(state,record);
  if (isVerified) recordExperience(state,record,{snapshot,evidenceRefs,event,candidate,result});
}

function verifyReplay(state, world) {
  // World after feedback may include normal end-round metabolism. Test both
  // stages without modifying the live world and never accept partial replay.
  if (w.hash(state) !== w.hash(world)) w.finishRound(state);
  if (w.hash(state) !== w.hash(world)) throw Error('NCE feedback rejected: world replay hash differs');
}

/**
 * Pass round-start world (before any decisions), after-round world, round's
 * ordered records and current native snapshot. Replays exclusively a clone,
 * verifies whole-world hash before issuing commands. Caller must submit
 * populationCommands in the actual native runtime step and persist cultural
 * events as part of the corresponding existing populationResult artifact.
 */
async function feedback({world,beforeWorld,records,snapshot}) {
  const state = prepareReplay({world,beforeWorld,records,snapshot});
  const result = {populationCommands:[],culturalEvents:{}};
  const persistedIds = new Set(snapshot.ecologicalState?.runtime?.resultIds || []);
  for (const record of records) await processRecord(state,record,{snapshot,persistedIds,result});
  verifyReplay(state,world);
  return result;
}

function contextFor({snapshot,agentId}) {
  const individual = member(snapshot,agentId)?.individuals.find(i=>i.individualId === agentId);
  const transfers = (snapshot.archive || []).flatMap(entry=> {
    const event = entry.artifact?.culturalEvent;
    if (!event || event.measurement?.delta !== 1 || event.transmission.targetAgentId !== agentId) return [];
    return [{fact:event.artifact.content.fact,from:event.transmission.sourceAgentId,
      mode:event.transmission.mode,proof:event.measurement.integration.evidenceRefs[0]}];
  }).slice(-3);
  return {adaptiveExperience:individual?.phenotype?.strategy || null,culturalAcquisitions:transfers};
}

module.exports={feedback,contextFor};
