'use strict';
const assert = require('node:assert/strict');
const w = require('./world.cjs');
const evo = require('./evolution.cjs');
const dna = require('./dna.cjs');
const biome = require('../../backend/src/services/biomeCoordinationService');
const {validateRecipe} = require('../../backend/src/cognition/cognitiveRecipeService');

async function run() {
  const world = w.initialize(42,6);
  w.startRound(world);
  const beforeWorld = structuredClone(world);
  const obs = w.observation(world,world.agents[0]);
  const decision = {choice:'explore',message:''};
  const runtime = await biome.BiomeRuntime.create('Closed cognitive mutation fixture',{
    variant:'resource',maxTicks:6,environment:{opportunities:[{id:'society',descriptor:'Closed action',
      requiredCapabilities:[dna.CAPABILITY],opportunityScore:1,evidenceRefs:['fixture:world'],
      resourceProfile:{tokens:{minimum:1,preferred:100,maximum:100}}}]},authorizeExecution:async()=>true,
    executors:{local:async request=>({output:{agent:request.individualId,observationHash:w.hash(request.input.obs),decision,
      evolution:request.input.evolution},consumed:{tokens:1}})},
    verifyExecution:async proof=>({...proof,verified:w.validDecision(obs,proof.output.decision),evidenceRefs:['fixture:verified-choice']})
  });
  await runtime.step({resources:{tokens:100},totalBudget:100,individuals:world.agents.map(a=>dna.createIndividual(a,'mutation-fixture'))});
  let snapshot = await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  const population = snapshot.populations[0];
  const selected = evo.prepare({snapshot,obs});
  assert(selected.context.cognitiveRecipe.instructions.length>0);
  assert.deepEqual(selected.receipt,evo.prepare({snapshot,obs}).receipt,'baseline deterministic per observation');
  assert(validateRecipe(selected.receipt.active.recipe).valid);
  assert.equal(selected.receipt.mutantApplied,false);
  const execution = await biome.executeSessionWork(runtime.sessionId,{executionId:'r1-a1',populationId:population.populationId,
    individualId:'a1',providerId:'local',capability:dna.CAPABILITY,resources:{tokens:2},input:{obs,evolution:selected.receipt}},runtime.options);
  const actual = execution.execution;
  assert.equal(actual.status,'verified');
  const receipt = {sessionId:runtime.sessionId,executionId:actual.executionId,status:actual.status,
    outputDigest:actual.outputDigest,evidenceRefs:actual.evidenceRefs};
  const record = w.apply(world,'a1',{decision,info:{receipt,concepts:{evolution:selected.receipt}}});
  w.finishRound(world);
  const untouched = w.hash(world);
  snapshot = await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  const input = {snapshot,beforeWorld,world,records:[record]};
  // Controlled RNG for deterministic validation of the native mutation path.
  const original = Math.random;
  let result;
  try { Math.random = () => 0.9; result = evo.feedback(input); }
  finally { Math.random = original; }
  const event = result.evolutionEvents['r1-a1'];
  assert(event);
  assert.equal(event.dnaUnchanged,true);
  assert.equal(event.promoted,false);
  assert.equal(event.mutantApplied,false);
  assert.equal(event.independentFitnessEvidence.length,0);
  assert.equal(w.hash(world),untouched);
  assert.equal(event.status,'shadow-candidate');
  assert.notDeepEqual(event.candidate.recipe.keys,event.parent.recipe.keys);
  assert.equal(event.candidate.origin.operator,'mutation');
  assert(validateRecipe(event.candidate.recipe).valid);
  assert(event.candidate.attempts <= event.parent.mutationBudget);
  assert(event.candidate.metrics.cost <= event.parent.metrics.cost+1);
  assert.equal(event.lineage.parentRecipeId,event.candidate.origin.parent);
  assert.equal(event.lineage.candidateDigest,w.hash(event.candidate.recipe));
  const bad = structuredClone(snapshot);
  bad.ecologicalState.runtime.executions['r1-a1'].output.evolution.active.recipe.keys=['fake'];
  assert.deepEqual(evo.feedback({...input,snapshot:bad}).evolutionEvents,{});
  const corrupted = structuredClone(world);
  corrupted.agents[0].energy=1;
  assert.throws(()=>evo.feedback({...input,world:corrupted}),/world replay hash differs/);
  await runtime.step({populationResults:[{id:'world-result:1:a1',populationId:population.populationId,individualId:'a1',
    productivity:1,evidenceRefs:event.evidenceRefs,artifact:{agent:'a1',evolutionEvent:event}}]});
  const saved = await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  assert.equal(saved.populations.flatMap(p=>p.individuals).length,6);
  assert.equal(saved.populations.flatMap(p=>p.individuals).find(i=>i.individualId==='a1').genome.contentHash,event.originalGenomeHash);
  assert.deepEqual(evo.feedback({...input,snapshot:saved}).evolutionEvents,{});
  assert(saved.archive.some(x=>x.artifact?.evolutionEvent?.lineage.candidateDigest===event.lineage.candidateDigest));
  console.log('PASS native cognitive recipe expression, bounded mutation, lineage/evidence, candidate-only + six residents');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
