'use strict';
// Actual GenOS CognitiveKey recipes, used as cognitive phenotype instructions.
// Mutation is a bounded *shadow* experiment; an admissible world action is not
// evidence that an unexecuted mutant outperforms its parent. DNA and the live
// population never change here. Candidate promotion requires an independent
// behavioral evaluation which this resource-matched pilot does not perform.
const w = require('./world.cjs');
const resolver = require('../../backend/src/services/cognition/cognitivePhenotypeResolverService');
const native = require('../../backend/src/cognition/cognitiveRecipeEvolution');
const { validateRecipe } = require('../../backend/src/cognition/cognitiveRecipeService');
const { COGNITIVE_KEYS } = require('../../backend/src/cognition/cognitiveKeyDefinitions');

const MAX_KEYS = 2;
const MAX_ATTEMPTS = 3;
const core = ['round', 'agent', 'name', 'choice', 'valid', 'detail', 'message', 'effect'];
const keyMap = new Map(COGNITIVE_KEYS.map(key => [key.id,key]));
const lookup = (snapshot,id) => snapshot.populations.flatMap(p => p.individuals).find(i => i.individualId === id);

function needsOf(obs) {
  // Observable decision context, not a population-wide objective or reward.
  const needs = ['hidden_tradeoff'];
  if (obs.local.neighbors.length) needs.push('relational_blindness');
  if (obs.choices.some(a => a.type === 'explore')) needs.push('exploration_inhibition');
  return needs;
}

function baseline(obs) {
  const needs = needsOf(obs);
  const phenotype = resolver.resolvePhenotype({mission:needs.join(' ').replaceAll('_',' '),
    regulatoryState:{maxKeys:MAX_KEYS}});
  if (!phenotype) throw Error('Native cognitive phenotype did not resolve');
  const recipe = {id:`recipe.society-${obs.person.id}-r${obs.round}`,label:'Resident decision phenotype',
    keys:phenotype.keys,ordering:[],objective:{increase:needs}};
  const validation = validateRecipe(recipe,COGNITIVE_KEYS);
  if (!validation.valid) throw Error('Native baseline recipe invalid: '+validation.errors.join('; '));
  return {recipe:validation.recipe,metrics:validation.metrics,mutationBudget:phenotype.mutationBudget,dnaUnchanged:true};
}

function prepare({snapshot,obs}) {
  const individual = lookup(snapshot,obs.person.id);
  if (!individual?.genome?.contentHash) throw Error('Native resident genome missing for cognitive phenotype');
  const active = baseline(obs);
  const instructions = active.recipe.keys.map(id => ({id,instruction:keyMap.get(id).instruction}));
  const receipt = {schema:'twin-societies.recipe.v1',observationHash:w.hash(obs),
    agentId:obs.person.id,genomeHash:individual.genome.contentHash,active,
    status:'resolved-native-phenotype',mutantApplied:false};
  return {context:{cognitiveRecipe:{recipeId:active.recipe.id,instructions,dnaUnchanged:true}},receipt};
}

function matchesReceipt(snapshot,record,execution) {
  const receipt = record.receipt;
  return record.valid && receipt?.status === 'verified' && execution?.status === 'verified' &&
    receipt.sessionId === snapshot.sessionId && execution.individualId === record.agent &&
    execution.outputDigest === receipt.outputDigest && execution.outputDigest === w.hash(execution.output);
}

function matchesOutput(output,record,obs) {
  return output?.observationHash === w.hash(obs) && output?.decision?.choice === record.choice &&
    output?.decision?.message === record.message && output.evolution &&
    record.concepts?.evolution && w.hash(record.concepts.evolution) === w.hash(output.evolution);
}

function verified({snapshot,record,obs}) {
  const execution = snapshot.ecologicalState?.runtime?.executions?.[record.receipt?.executionId];
  if (!matchesReceipt(snapshot,record,execution) || !matchesOutput(execution.output,record,obs)) return null;
  if (!Array.isArray(execution.evidenceRefs) || !execution.evidenceRefs.length) return null;
  const prior = execution.output.evolution;
  // Re-derive independently from the original world observation and DNA.
  if (w.hash(prior) !== w.hash(prepare({snapshot,obs}).receipt)) return null;
  return {execution,prior};
}

function distinctMutation(active) {
  if (!resolver.canMutate(active.recipe,active)) return null;
  for (let attempts=1; attempts<=Math.min(active.mutationBudget,MAX_ATTEMPTS); attempts++) {
    const child = native.mutateRecipe(active.recipe,COGNITIVE_KEYS,{maxKeys:MAX_KEYS,maxCostWeight:active.metrics.cost+1});
    if (!child || w.hash(child.keys) === w.hash(active.recipe.keys)) continue;
    const validated = validateRecipe({...child,id:active.recipe.id+'-candidate'},COGNITIVE_KEYS);
    if (validated.valid) return {recipe:validated.recipe,metrics:validated.metrics,origin:child.origin,attempts};
  }
  return null;
}

function replay(state,record) {
  const info = Object.fromEntries(Object.entries(record).filter(([name])=>!core.includes(name)));
  const decision = record.valid ? {choice:record.choice,message:record.message}:null;
  const applied = w.apply(state,record.agent,{decision,info});
  if (core.some(name=>applied[name] !== record[name])) throw Error('Evolution world replay differs for '+record.agent);
}

function eventFor(proof,record) {
  const {execution,prior} = proof;
  const candidate = distinctMutation(prior.active);
  return {schema:'twin-societies.evolution.v1',kind:'cognitive-recipe-mutation',agentId:record.agent,
    originalGenomeHash:prior.genomeHash,dnaUnchanged:true,executionId:execution.executionId,
    parent:prior.active,candidate,status:candidate?'shadow-candidate':'no-distinct-valid-candidate',
    evidenceRefs:[...execution.evidenceRefs,'world:applied:'+record.round+':'+record.agent+':'+w.hash(record)],
    lineage:{parentRecipeId:prior.active.recipe.id,candidateRecipeId:candidate?.recipe.id || null,
      parentDigest:w.hash(prior.active.recipe),candidateDigest:candidate?w.hash(candidate.recipe):null},
    independentFitnessEvidence:[],promoted:false,mutantApplied:false,
    limitation:'The parent action and candidate schema are verified; the candidate has no independent behavioral fitness evidence.'};
}

function roundStart({snapshot,records,beforeWorld,world}) {
  if (!beforeWorld || !world || !snapshot || !Array.isArray(records)) throw Error('Evolution requires before/after world and native snapshot');
  const state = structuredClone(beforeWorld);
  if (state.round === world.round-1) w.startRound(state);
  if (state.round !== world.round || records.some(r=>r.round !== world.round)) throw Error('Evolution round mismatch');
  return state;
}

function verifyReplayedWorld(state,world) {
  if (w.hash(state) !== w.hash(world)) w.finishRound(state);
  if (w.hash(state) !== w.hash(world)) throw Error('Evolution feedback rejected: world replay hash differs');
}

function feedback(input) {
  const {snapshot,records,world} = input;
  const state = roundStart(input);
  const events = {};
  const persisted = new Set(snapshot.ecologicalState?.runtime?.resultIds || []);
  for (const record of records) {
    const obs = w.observation(state,state.agents.find(a=>a.id===record.agent));
    const proof = verified({snapshot,record,obs});
    replay(state,record);
    if (proof && !persisted.has('world-result:'+record.round+':'+record.agent)) events[record.receipt.executionId] = eventFor(proof,record);
  }
  verifyReplayedWorld(state,world);
  return {evolutionEvents:events};
}

module.exports = {prepare,feedback};
