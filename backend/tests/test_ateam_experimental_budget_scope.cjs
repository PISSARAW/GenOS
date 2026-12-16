'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/experimentalBudgetFixture.cjs');
const { attach } = require('../src/services/aTeam/dispatchModelBudget');
const { workerLaunchPayload } = require('../bin/workerLaunchPayload.cjs');
const inherited = require('../bin/directWorkerInheritedBudget.cjs');

async function qualify(world) {
  const budget = { accountingMode: 'experimental_tokens_duration', tokens: 20000,
    costUsd: null, latencyMs: 60000, events: 100 };
  const group = await fixture.collective(world, budget), workerId = await fixture.child(group);
  const context = { orchestratorId: group.parentId, missionId: group.missionId,
    task: 'Write a bounded contribution.', request: { executionBudget: budget } };
  const setup = { db: world.db, context, request: context.request,
    team: { members: [{ role: 'bounded_worker', executionBudgetTokens: 10000 }] } };
  await attach(setup);
  assert.deepEqual(setup.team.members[0].modelBudgetScope, group.scope);
  const payload = workerLaunchPayload({ context, workerId, member: setup.team.members[0], parent: {} });
  assert.deepEqual(payload.modelBudgetScope, group.scope);
  const mission = { agentId: workerId, modelBudgetScope: payload.modelBudgetScope,
    executionBudget: payload.execution_budget };
  const input = { db: world.db, context, parent: { id: group.parentId }, mission };
  assert.deepEqual(await inherited.validate(input), group.scope);
  const tampered = { ...mission, modelBudgetScope: { ...group.scope, tokens: 20001 } };
  await assert.rejects(inherited.validate({ ...input, mission: tampered }), /differs from authority/);
  await assert.rejects(inherited.validate({ ...input, context: { ...context, missionId: 'other-mission' } }),
    /mission identity mismatch/);
  await attach(setup);
  assert.equal(setup.team.members[0].modelBudgetScope.deadlineAt, group.scope.deadlineAt,
    'reattaching cannot restart the collective deadline');
}

async function main() {
  const world = await fixture.create();
  try { await qualify(world); }
  finally { await fixture.close(world); }
  console.log('A-Team shared experimental budget survives dispatch; forged scope and mission are refused.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
