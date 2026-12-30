'use strict';
const assert = require('node:assert/strict');
const { recall } = require('./memory.cjs');
const { hash } = require('./world.cjs');
function entry(id, agent, status = 'verified') {
  const output = {agent, decision:{choice:'teach:a2:maison',message:'Partager une découverte'}};
  return { executionId:id, individualId:agent, status, output, outputDigest:hash(output), evidenceRefs:['world:validated:'+id] };
}
const journal = {
  good: entry('r1-a1','a1'), other: entry('r1-a2','a2'),
  bad: entry('r2-a1','a1','failed'), tampered: {...entry('r3-a1','a1'),outputDigest:'wrong'},
  future: entry('r5-a1','a1')
};
const obs = { round:4, person:{id:'a1',aspiration:'Partager',location:'Habitations'} };
const result = recall({ archive: [], ecologicalState:{runtime:{executions:journal}} }, obs);
assert.equal(result.candidateCount,1);
assert.deepEqual(result.entries.map(x=>x.id),['r1-a1']);
assert.equal(result.entries[0].policy,'situational-recall-v1');
assert(result.tokensEstimated <= 240);
console.log('PASS: native verified decision recalled despite empty selected archive; isolation, digest, failure and future filters');
