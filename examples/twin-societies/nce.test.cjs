'use strict';
const assert = require('node:assert/strict');
const w = require('./world.cjs');
const nce = require('./nce.cjs');
const biome = require('../../backend/src/services/biomeCoordinationService');

async function run() {
  const cap='society.action';
  const world=w.initialize(42,2), teacher=world.agents[0], learner=world.agents[1];
  // Fixture's discovery itself is obtained by the same real world action.
  w.startRound(world);
  w.apply(world,teacher.id,{decision:{choice:'explore',message:''}});
  w.finishRound(world);
  w.startRound(world);
  const beforeWorld=structuredClone(world);
  const decision={choice:'teach:a2:maison',message:'Voici la maison'};
  const obs=w.observation(world,teacher);
  assert(w.validDecision(obs,decision));
  const runtime=await biome.BiomeRuntime.create('Closed NCE adapter verification fixture',{
    variant:'resource',maxTicks:6,environment:{opportunities:[{id:'society',descriptor:'Closed action',
      requiredCapabilities:[cap],opportunityScore:1,evidenceRefs:['fixture:world'],
      resourceProfile:{tokens:{minimum:1,preferred:100,maximum:100}}}]},
    authorizeExecution:async()=>true,
    executors:{local:async request=>({output:{agent:request.individualId,observationHash:w.hash(request.input.obs),decision},consumed:{tokens:1}})},
    verifyExecution:async proof=>({...proof,verified:w.validDecision(obs,proof.output.decision),evidenceRefs:['fixture:verified-choice']})
  });
  await runtime.step({resources:{tokens:100},totalBudget:100,individuals:world.agents.map(a=>({
    individualId:a.id,capabilities:[cap],phenotype:{focus:a.aspiration}}))});
  let snap=await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  const population=snap.populations[0];
  const native=await biome.executeSessionWork(runtime.sessionId,{executionId:'r2-a1',populationId:population.populationId,
    individualId:teacher.id,providerId:'local',capability:cap,resources:{tokens:2},input:{obs}},runtime.options);
  assert.equal(native.execution.status,'verified');
  const nativeReceipt=native.execution;
  const receipt={sessionId:runtime.sessionId,executionId:nativeReceipt.executionId,status:nativeReceipt.status,
    outputDigest:nativeReceipt.outputDigest,evidenceRefs:nativeReceipt.evidenceRefs};
  const record=w.apply(world,teacher.id,{decision,info:{receipt}});
  w.finishRound(world);
  const untouched=w.hash(world);
  snap=await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  const input={world,beforeWorld,records:[record],snapshot:snap};
  const result=await nce.feedback(input);
  assert.equal(w.hash(world),untouched,'adapter must not touch the live world');
  assert.equal(result.populationCommands.length,1);
  assert.equal(result.populationCommands[0].individualId,learner.id);
  const measured=result.culturalEvents[receipt.executionId];
  assert.equal(measured.measurement.before,0);
  assert.equal(measured.measurement.after,1);
  assert.equal(measured.measurement.delta,1);
  assert.deepEqual(measured.measurement.causalOrder,['before','transfer','after']);
  assert.equal(measured.transmission.status,'transmitted');
  assert((await nce.feedback({...input,snapshot:{...snap,sessionId:'forged'}})).populationCommands.length===0);
  const forged=structuredClone(snap);forged.ecologicalState.runtime.executions[receipt.executionId].outputDigest='forged';
  assert.equal((await nce.feedback({...input,snapshot:forged})).populationCommands.length,0);
  const tampered=structuredClone(world);tampered.agents[1].knowledge=[];
  await assert.rejects(nce.feedback({...input,world:tampered}),/world replay hash differs/);

  await runtime.step({populationCommands:result.populationCommands,populationResults:[{
    id:'world-result:2:a1',populationId:population.populationId,individualId:teacher.id,
    productivity:1,evidenceRefs:result.populationCommands[0].evidenceRefs,artifact:{agent:teacher.id,culturalEvent:measured}
  }]});
  snap=await biome.sessionSnapshot(runtime.sessionId,runtime.options);
  assert.equal(snap.ecologicalState.phenotypeAdaptations.length,1);
  assert.deepEqual(snap.ecologicalState.phenotypeAdaptations[0].evidenceRefs,result.populationCommands[0].evidenceRefs);
  assert.match(nce.contextFor({snapshot:snap,agentId:learner.id}).adaptiveExperience,/maison/);
  assert.equal(nce.contextFor({snapshot:snap,agentId:learner.id}).culturalAcquisitions[0].fact,'maison');
  assert.equal(nce.contextFor({snapshot:snap,agentId:teacher.id}).culturalAcquisitions.length,0);
  assert.equal((await nce.feedback({...input,snapshot:snap})).populationCommands.length,0,'no duplicate native result replay');
  console.log('PASS NCE native cultural transfer, runtime phenotype adaptation, proof binding, replay, bounded context');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
