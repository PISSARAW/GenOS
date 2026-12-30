'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const runner = require('./runner.cjs');

async function run() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-twins-v2-'));
  const config = { agents: '2', rounds: '2', seed: '42', fixture: true, batch: '1', out };
  const first = await runner.run(config);
  assert.equal(first.status, 'paused_at_round_boundary');
  const second = await runner.run({ resume:true, batch:'1', out });
  assert.equal(second.status, 'complete');
  assert.equal(second.protocol.genosSession, first.protocol.genosSession);
  assert.equal(second.A.history.length, 4);
  assert.equal(second.B.history.length, 4);
  const after = second.B.history.filter(r=>r.round===2);
  assert(after.every(r => r.concepts.memory.entries.length === 1));
  assert(after.every(r => r.concepts.dna.format === 'AgentDNA/v2'));
  assert(after.every(r => r.concepts.governance.allowed && r.receipt.status === 'verified'));
  assert.equal(new Set(second.B.history.map(r => r.receipt.executionId)).size,4);
  assert(second.genosTicks.every(t => t.concepts.cognitiveMutations.every(m => !m.promoted)));
  assert(second.B.history.every(r => r.concepts.morphology.fullTopology === 'biome'));
  console.log('PASS V2 paired resume: native DNA, verified memory used after reopen, governance, cognitive recipes and receipts');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
