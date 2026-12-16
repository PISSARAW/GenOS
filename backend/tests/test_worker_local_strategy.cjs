'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const worldService = require('./helpers/liveCodexQualificationWorld.cjs');
const choices = require('../src/services/agents/workerLocalStrategyService');

async function main() {
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'genos-local-strategy-'));
  const world = await worldService.create(directory);
  try {
    const group = await worldService.collective(world);
    const spec = { kind: 'adaptive_worker', tokens: 20000, task: 'Private local strategy test',
      limits: { maxStrategyChanges: 1 } };
    const member = await worldService.worker(group, spec);
    const input = { agentId: member.id, parentId: group.parentId, missionId: group.missionId,
      strategy: 'controlled_probe', reason: 'Observe a local bound' };
    const contracts = require('../src/services/strategyContractService');
    const parent = await contracts.getLatestContract(group.db, group.parentId, group.workspace.id);
    const first = await choices.select(group.db, input);
    assert.equal(first.scope, 'worker_local_selection');
    assert.equal(first.executesStrategy, false);
    assert.equal(first.sequence, 1);
    assert.match(first.evidence[0], /^worker-strategy:[a-f0-9]{64}$/);
    await assert.rejects(choices.select(group.db, { ...input, strategy: 'causal_bisection' }), /quota exhausted/);
    await assert.rejects(choices.select(group.db, { ...input, strategy: 'unassigned' }), /Unassigned/);
    await assert.rejects(choices.select(group.db, { ...input, parentId: 'foreign-parent' }), /not assigned/);
    await assert.rejects(choices.select(group.db, { ...input, missionId: 'foreign-mission' }), /active parent mission/);
    await assert.rejects(choices.select(group.db, { ...input, agentId: group.parentId }), /requires a worker/);
    const concurrent = await worldService.worker(group, spec);
    const races = await Promise.allSettled([choices.select(group.db, { ...input, agentId: concurrent.id }),
      choices.select(group.db, { ...input, agentId: concurrent.id, strategy: 'causal_bisection' })]);
    assert.equal(races.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal((await group.db.get('SELECT COUNT(*) AS n FROM worker_local_strategy_choices')).n, 2);
    assert.deepEqual(await contracts.getLatestContract(group.db, group.parentId, group.workspace.id), parent);
    console.log('Worker local strategy persists once, fences authority and concurrency, and preserves the parent: PASS');
  } finally {
    await worldService.close();
    const resolved = fs.realpathSync(directory);
    assert.equal(path.dirname(resolved), fs.realpathSync(require('node:os').tmpdir()));
    assert(path.basename(resolved).startsWith('genos-local-strategy-'));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
