'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const catalogService = require('../src/services/agents/workerTypeCatalog');
const batch = require('../src/services/agents/parentWorkerBatch');
const store = require('../src/services/experimentalBudgetStore');
const catalog = catalogService.build();
const defaults = { catalogHash:catalog.hash, revision:0, maxParallel:4, defaultTokens:32768 };
const budget = tokens => ({ accountingMode:'experimental_tokens_duration', tokens, costUsd:null, latencyMs:60000, events:100 });
let world;
test.before(async () => { world = await fixture.create(); });
test.after(async () => { if(world)await fixture.close(world); });

function member(kind, tokens) {
  return { assignment:{workerKind:kind}, mission:'Inspect an independent input.', tokens,
    selectionReason:'Use the declared type capabilities for this independent subtask.' };
}

function request(workers) {
  return { operation:'workers', requestId:'parallel-test', expectedRevision:0, catalogHash:catalog.hash, workers };
}

function context(group, runWorker) {
  return { ...defaults, parentId:group.parentId, scope:group.scope, budget:group.budget, runWorker };
}

test('all nineteen type DNA profiles match native capabilities, policies and evidence', () => {
  const kinds = require('../src/services/agents/workerKindService');
  assert.equal(catalog.workers.length,19);
  assert.equal(catalog.workers.some(worker=>worker.kind==='sub_orchestrator'),false);
  for (const worker of catalog.workers) {
    assert.deepEqual(worker.typeDna.capabilities,kinds.KIND_CAPABILITIES[worker.kind]);
    assert.deepEqual(worker.typeDna.policy,require('../src/services/agents/workerPolicyService').workerPolicy(worker.kind));
    assert.equal(worker.evidence.artifact,kinds.kindDefinition(worker.kind).artifact);
    assert.equal(worker.historicalPerformance,null);
    assert.equal(worker.authority.catalogGrantsTools,false);
    const contract=kinds.buildWorkerContract(worker.kind,{specialtyNiche:'fixture',
      hostContractId:'fixture-host',hostCapabilities:['host_bound']});
    assert.deepEqual(worker.typeDna.phenotype.authorityDefaults,contract.authority);
  }
  assert.equal(catalog.hash,catalogService.build().hash);
  assert.notEqual(catalog.hash,catalogService.build({requestedTokens:1000}).hash);
  assert.equal(catalog.workers.find(worker=>worker.kind==='adaptive_worker').resources.requested.maxTokens,20000);
  assert.equal(catalog.workers.find(worker=>worker.kind==='math_worker').nativeOnly,true);
});

test('batch validates rationale, native prerequisites, ceilings, catalog and protected fields before dispatch', () => {
  const valid = request([member('adaptive_worker',2000),member('liaison_worker',3000)]);
  assert.equal(batch.plan(valid,defaults).tokens,5000);
  const mutate = change => { const copy=structuredClone(valid);change(copy);return copy; };
  const invalid = [
    [copy=>{copy.workers[0].assignment.workerKind='sub_orchestrator';},'BATCH_CHILD_KIND_FORBIDDEN'],
    [copy=>{copy.workers[0].assignment.workerKind='invented';},'BATCH_CHILD_KIND_FORBIDDEN'],
    [copy=>{copy.workers[0].assignment.parentId='another-parent';},'BATCH_ASSIGNMENT_FIELDS'],
    [copy=>{copy.workers[0].tokens=32768;},'BATCH_WORKER_TOKEN_CEILING'],
    [copy=>{copy.workers[0].selectionReason='';},'BATCH_SELECTION_REASON_REQUIRED'],
    [copy=>{copy.catalogHash='wrong';},'BATCH_CATALOG_MISMATCH'],
    [copy=>{copy.expectedRevision=1;},'BATCH_STALE_REVISION'],
    [copy=>{copy.workers=Array(5).fill(member('liaison_worker',10));},'BATCH_PARALLEL_LIMIT'],
    [copy=>{copy.workers[0].assignment.workerKind='specialist';},'SPECIALIST_NICHE_REQUIRED'],
    [copy=>{copy.workers[0].assignment.workerKind='formal_worker';},'WORKER_NATIVE_METHOD_REQUIRED']
  ];
  for (const [change,code] of invalid) assert.throws(()=>batch.plan(mutate(change),defaults),{code});
});

test('sum above remaining capacity, stopped scope and foreign parent dispatch nobody',async () => {
  const group = await fixture.collective(world,budget(6000));let calls=0;
  const ctx=context(group,()=>{calls++;});
  await assert.rejects(batch.execute(group.db,ctx,request([member('adaptive_worker',4000),member('liaison_worker',3000)])),{code:'BATCH_COLLECTIVE_TOKENS_INSUFFICIENT'});
  const foreign=await fixture.collective(world,budget(6000));
  await assert.rejects(batch.execute(group.db,{...ctx,parentId:foreign.parentId},request([member('liaison_worker',1000)])));
  await group.db.run('UPDATE experimental_model_budget_scopes SET halted_reason=? WHERE id=?','operator_stop',group.scope.id);
  await assert.rejects(batch.execute(group.db,ctx,request([member('liaison_worker',1000)])),{code:'BATCH_COLLECTIVE_STOPPED'});
  assert.equal(calls,0);
});

test('all sibling returns are joined even when a dispatch throws synchronously',async () => {
  const group=await fixture.collective(world,budget(6000));let completed=false;
  const result=await batch.execute(group.db,context(group,worker=>{
    if(worker.assignment.workerKind==='adaptive_worker')throw Error('fixture refusal');
    return new Promise(resolve=>setTimeout(()=>{completed=true;resolve({unverified:true});},25));
  }),request([member('adaptive_worker',2000),member('liaison_worker',3000)]));
  assert.equal(completed,true);
  assert.deepEqual(result.results.map(item=>item.status),['rejected','fulfilled']);
  assert.equal(result.candidateVerified,false);
});

test('real parallel CLI fixtures each observe their reservation before spawn and settle the same scope',async () => {
  const group=await fixture.collective(world,budget(10000));
  const cli=require('./helpers/parentBatchCliFixture.cjs');
  const result=await batch.execute(group.db,context(group,worker=>cli.run(group,worker)),
    request([member('adaptive_worker',4000),member('liaison_worker',5000)]));
  assert.deepEqual(result.results.map(item=>item.status),['fulfilled','fulfilled']);
  for(const entry of result.results)assert.equal(entry.result.reservationBeforeSpawn,true,entry.result.stderr);
  const rows=await group.db.all('SELECT * FROM experimental_model_budget_sessions WHERE scope_id=?',group.scope.id);
  assert.equal(rows.length,2);
  assert(rows.every(row=>row.status==='settled'&&row.provider_started===1),JSON.stringify({rows,result}));
  assert(Math.max(...rows.map(row=>row.created_at))<Math.min(...rows.map(row=>row.closed_at)));
  const current=await store.status(group.db,group.scope.id);
  assert.equal(current.observedTokens,180);
  assert.equal(current.chargedTokens,180);
  assert.equal(current.remainingTokens,9820);
  assert.equal(result.candidateVerified,false,'CLI fixture transport never proves a model or chess result');
});
