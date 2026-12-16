'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/realWorkerFixture.cjs');
const { seed } = require('./test_bounded_worker_delegation');
const execution = require('../src/services/strategyExecutionService');
const oracle = require('../src/services/agentProcessNativeOracle');
const phase = require('../src/services/agents/parentWorkerPhase');
const checks = require('../src/services/epistemic/parentWorkerRequestContract');
const catalog = require('../src/services/agents/workerTypeCatalog').build();
const evaluator = { domain: checks.DOMAIN, version: 1, revision: 0,
  catalogHash: catalog.hash, maxParallel: 4, defaultTokens: 26000 };

function proposal() {
  return { operation: 'workers', requestId: 'independent-dossiers', expectedRevision: 0,
    catalogHash: catalog.hash, workers: [{ assignment: { workerKind: 'adaptive_worker' },
      tokens: 20000, mission: 'Propose an unverified chess strategy.', selectionReason: 'Explore an independent strategy.' }] };
}

function report(action = proposal()) {
  const claims = [{ statement: JSON.stringify({ laplace: action }), evidence: ['mission'] }];
  return { outcome: 'success', claims, childSummaries: [],
    workerArtifact: { type: 'dossier', content: { claims, childSummaries: [] }, provenance: { sourceRefs: ['mission'] } },
    uncertainties: ['Chess correctness requires independent verification.'] };
}

async function context(value) {
  const contractRecord = await seed(value.db, value.workspace);
  const methodContract = { version: 1, methodId: 'prompt_defined', requiredCapabilities: [], evaluator };
  const workerContract = require('../src/services/agents/workerKindService').buildWorkerContract('sub_orchestrator', {
    parentAgentId: 'delegation-root', methodContract, workerTokenLimit: 32768, prompt: 'Return a parent proposal.' });
  await value.db.run(`UPDATE agents SET metadata_json=? WHERE id='delegation-sub'`,
    JSON.stringify({ workerKind: 'sub_orchestrator', workerContract }));
  const executionRun = await execution.createExecutionRun(value.db, { agentId: 'delegation-sub',
    contractRecord, missionId: 'delegation-mission', budget: { tokens: 32768, costUsd: 1, latencyMs: 120000 } });
  const ctx = { db: value.db, agentId: 'delegation-sub', executionRun, executable: process.execPath, contractRecord,
    state: { missionDomainState: {} }, runtimeBudget: executionRun.budget, autonomyPlan: {},
    dispatchedAgent: { execution_mode: 'worker', workspace_id: 'delegation-ws' },
    normalizedMission: { agentId: 'delegation-sub', missionId: 'delegation-mission', workerContract,
      workspaceRoot: value.workspace, workspaceId: 'delegation-ws', toolLease: [], timeoutMs: 120000 } };
  await require('../src/services/missionEnvelopeAuthority').seal(ctx);
  await require('../src/services/missionProtocols/runtime').initialize(ctx);
  return ctx;
}

function rejectsInvalidRequests() {
  const content = { workerKind: 'sub_orchestrator', methodContract: { evaluator }, report: report() };
  assert.equal(checks.verify(content), true);
  const registry = require('../src/services/morphogenesis/registry/topologyRegistry').createTopologyRegistry();
  const topology = { operation: 'topology', requestId: 'native-selection', expectedRevision: 0,
    mission: 'Request a registered collective.', topology: 'trinity', variantId: registry.variants.list('trinity')[0],
    workerAssignments: {}, configuration: {} };
  assert.equal(checks.verify({ ...content, report: report(topology) }), true);
  assert.equal(checks.verify({ ...content, report: report({ ...topology, variantId: 'unknown-variant' }) }), false);
  assert.equal(checks.verify({ ...content, report: report({ operation: 'final', candidate: null, reason: 'No verified candidate.' }) }), true);
  const variants = [
    { ...proposal(), expectedRevision: 1 },
    { ...proposal(), catalogHash: '0'.repeat(64) },
    { ...proposal(), workers: [{ ...proposal().workers[0], assignment: { workerKind: 'sub_orchestrator' } }] },
    { ...proposal(), workers: [{ ...proposal().workers[0], tokens: 999999 }] },
    { operation: 'final', candidate: { fen: 'unverified', strategy: {}, verification_status: 'verified' } }
  ];
  for (const action of variants) assert.equal(checks.verify({ ...content, report: report(action) }), false);
  assert.equal(checks.verify({ ...content, report: { ...report(), outcome: 'unresolved' } }), false);
}

async function qualify(ctx) {
  const evidenceReport = report();
  oracle.canonicalize(ctx, { payload: { evidenceReport } });
  const request = { parentId: 'delegation-root', workerId: ctx.agentId,
    missionId: 'delegation-mission', runId: ctx.executionRun.id };
  const payload = { executionRunId: request.runId, evidenceReport, usage: { input_tokens: 2, output_tokens: 1, cost_usd: 0.01 } };
  await execution.recordExecutionEvent(ctx.db, ctx.agentId, { id: 'phase-evidence', eventType: 'EVIDENCE_REPORT',
    timestamp: new Date().toISOString(), payload });
  const event = { id: 'phase-complete', eventType: 'AGENT_COMPLETED', timestamp: new Date().toISOString(), payload: structuredClone(payload) };
  const result = await oracle.recordExecutionEvent(ctx, event);
  assert.equal(result.run.status, 'completed', JSON.stringify(result));
  await ctx.db.run("UPDATE agents SET status='completed',runtime_pid=NULL WHERE id=?", ctx.agentId);
  const accepted = await phase.read(ctx.db, request);
  assert.deepEqual(JSON.parse(accepted.claims[0].statement), { laplace: proposal() });
  await refusals(ctx, request);
  const released = await phase.release(ctx.db, request);
  assert.equal(released.status, 'idle');
  assert.equal(released.scientificResultVerified, false);
  const run = await execution.getRun(ctx.db, request.runId);
  assert.equal(run.status, 'completed', 'rearming preserves the settled run');
  await assert.rejects(phase.release(ctx.db, request), { code: 'PHASE_NOT_COMPLETED' });
  const reservation = await require('../src/services/workerGarageService').reserveSlot(ctx.db, {
    orchestratorId: request.parentId, workerId: request.workerId, name: 'Next phase',
    role: 'sub_orchestrator', mission: 'Synthesize parent-returned hypotheses.'
  });
  assert(reservation);
  assert.equal((await ctx.db.get('SELECT status FROM agents WHERE id=?', ctx.agentId)).status, 'running');
}

async function refusals(ctx, request) {
  await assert.rejects(phase.release(ctx.db, { ...request, parentId: 'other-parent' }), { code: 'PHASE_PARENT_OR_MISSION_MISMATCH' });
  await assert.rejects(phase.release(ctx.db, { ...request, runId: 'stale-run' }), { code: 'PHASE_RUN_NOT_COMPLETED' });
  for (const status of ['error', 'unverified', 'blocked']) {
    await ctx.db.run('UPDATE agents SET status=? WHERE id=?', status, ctx.agentId);
    await assert.rejects(phase.read(ctx.db, request), { code: 'PHASE_NOT_COMPLETED' });
    await assert.rejects(phase.release(ctx.db, request), { code: 'PHASE_NOT_COMPLETED' });
  }
  await ctx.db.run("UPDATE agents SET status='completed',runtime_pid=123 WHERE id=?", ctx.agentId);
  await assert.rejects(phase.release(ctx.db, request), { code: 'PHASE_WORKER_NOT_QUIESCENT' });
  await ctx.db.run('UPDATE agents SET runtime_pid=NULL WHERE id=?', ctx.agentId);
  const state = require('../src/services/agentOrchestrationState');
  state.pendingWorkerRecoveries.set(ctx.agentId, {});
  try { await assert.rejects(phase.release(ctx.db, request), { code: 'PHASE_WORKER_NOT_QUIESCENT' }); }
  finally { state.pendingWorkerRecoveries.delete(ctx.agentId); }
}

async function main() {
  rejectsInvalidRequests();
  const value = await fixture.fixture({ 'mission.txt': 'Parent-mediated organizational proposals, no chess proof.' });
  try { await qualify(await context(value)); }
  finally { await fixture.close(value); }
  console.log('Parent phase: two native verifiers, bound report, controlled idle transition and negative controls passed. No model used.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
