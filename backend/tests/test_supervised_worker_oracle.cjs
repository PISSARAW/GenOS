'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/realWorkerFixture.cjs');
const { seed } = require('./test_bounded_worker_delegation');
const oracle = require('../src/services/agentProcessNativeOracle');
const execution = require('../src/services/strategyExecutionService');

function report() {
  return { outcome: 'success', claims: [{ statement: 'A complete candidate was written.', evidence: ['mission'] }],
    uncertainties: ['Literary quality has not been independently judged.'],
    workerArtifact: { type: 'creative_candidate', content: {
      candidate: 'Three candles on the table. Four years absent from her memory.',
      assumptions: ['The setting is fictional.'], falsificationTest: 'Reject if the child is really hidden.'
    }, provenance: { sourceRefs: ['mission'] } }, tests: [] };
}

async function context(value) {
  const { db, workspace } = value;
  const contractRecord = await seed(db, workspace);
  const methodContract = { version: 1, methodId: 'prompt_defined', requiredCapabilities: [], evaluator: {
    domain: 'text_constraints', version: 1, minWords: 5, maxWords: 30,
    requiredTerms: [['three candles'], ['four years'], ['memory']] } };
  methodThroughLaunch(methodContract);
  const workerContract = require('../src/services/agents/workerKindService').buildWorkerContract('creative_worker', {
    parentAgentId: 'delegation-root', methodContract, prompt: 'Write a fictional song.' });
  await db.run(`INSERT INTO agents (id,name,role,status,execution_mode,parent_agent_id,workspace_id,metadata_json)
    VALUES ('external-author','Author','literary_author','running','worker','delegation-root','delegation-ws',?)`,
  JSON.stringify({ workerKind: 'creative_worker', workerContract }));
  await db.run("INSERT INTO mission_agents (mission_id,agent_id,role) VALUES ('delegation-mission','external-author','worker')");
  const executionRun = await execution.createExecutionRun(db, { agentId: 'external-author',
    contractRecord, missionId: 'delegation-mission', budget: { tokens: 10000, costUsd: 1, latencyMs: 120000 } });
  const ctx = { db, agentId: 'external-author', executionRun, executable: process.execPath, contractRecord,
    state: { missionDomainState: {} },
    runtimeBudget: executionRun.budget, autonomyPlan: {},
    dispatchedAgent: { execution_mode: 'worker', workspace_id: 'delegation-ws' },
    normalizedMission: { agentId: 'external-author', missionId: 'delegation-mission', workerContract,
      workspaceRoot: workspace, workspaceId: 'delegation-ws', toolLease: [], timeoutMs: 120000 } };
  await require('../src/services/missionEnvelopeAuthority').seal(ctx);
  await require('../src/services/missionProtocols/runtime').initialize(ctx);
  return ctx;
}

function methodThroughLaunch(methodContract) {
  const members = [{ role: 'literary_author', subSystem: 'writing' }];
  const resolve = require('../src/services/aTeam/dispatchWorkerAssignments').resolve;
  const assignments = resolve({ worker_assignments: { literary_author: { workerKind: 'creative_worker', methodContract } } }, members);
  assert.throws(() => resolve({ worker_assignments: { writing: { methodContract } } }, members),
    { code: 'A_TEAM_UNKNOWN_ASSIGNMENT_ROLE' });
  const resolved = require('../src/services/topologyWorkerKindService').applyTopologyWorkerKinds('a_team', members, assignments);
  const plan = require('../src/services/aTeamStageScheduler').stagePlanFor({ orchestratorId: 'parent', members: resolved, planId: 'plan' });
  const payload = require('../bin/workerLaunchPayload.cjs').workerLaunchPayload({ context: { request: {} },
    member: plan.members[0], workerId: 'author', parent: {} });
  assert.deepEqual(payload.methodContract.evaluator, methodContract.evaluator);
}

async function qualify(ctx) {
  const evidenceReport = report();
  oracle.canonicalize(ctx, { payload: { evidenceReport } });
  assert.deepEqual(oracle.evidencePayload('EVIDENCE_REPORT', evidenceReport), { evidenceReport });
  const transport = oracle.evidencePayload('EVIDENCE_REPORT', evidenceReport);
  transport.executionRunId = ctx.executionRun.id;
  assert.equal(transport.evidenceReport.executionRunId, undefined, 'transport metadata cannot enter the report hash');
  const payload = { executionRunId: ctx.executionRun.id, evidenceReport, usage: { tokens: 3, cost_usd: 0.01 } };
  await execution.recordExecutionEvent(ctx.db, ctx.agentId, { id: 'external-evidence',
    eventType: 'EVIDENCE_REPORT', timestamp: new Date().toISOString(), payload: { ...transport, usage: payload.usage } });
  const event = { id: 'external-completed', eventType: 'AGENT_COMPLETED',
    timestamp: new Date().toISOString(), payload: structuredClone(payload) };
  await assert.rejects(execution.recordExecutionEvent(ctx.db, ctx.agentId, event), { code: 'MISSION_EVIDENCE_REQUIRED' });
  const mismatched = structuredClone(event);
  mismatched.payload.executionRunId = 'other-run';
  await assert.rejects(oracle.prepare(ctx, mismatched), /RUNTIME_COMPLETION_RUN_MISMATCH/);
  const result = await oracle.recordExecutionEvent(ctx, event);
  assert.ok(event.payload.nativeOracleRef.hash);
  assert.equal(result.run.status, 'completed', JSON.stringify(result));
  const receipt = await require('../src/services/biologicalWorkerStore').receipt(ctx.db, ctx.executionRun.id);
  assert.equal(receipt.result.verified, true, JSON.stringify(receipt));
  assert.equal(receipt.semanticVerification.accepted, true);
  const changed = structuredClone(event);
  changed.payload.evidenceReport.workerArtifact.content.candidate = 'Changed after verification';
  await assert.rejects(require('../src/services/missionProtocols/evidence').guardEvent(
    await require('../src/services/missionProtocols/context').load(ctx.db, ctx.executionRun.id), changed));
  assert.equal(await oracle.prepare(ctx, event), false, 'a referenced terminal must not reserve another oracle');
}

async function main() {
  cumulativeCosts();
  reviewedHome();
  experimentalCosts();
  const value = await fixture.fixture({ 'brief.txt': 'A fictional narrative song.' });
  try { await qualify(await context(value)); await terminalRefusal(); }
  finally { await fixture.close(value); }
  await refusesUnsatisfiedText();
  console.log('External worker: missing proof refused, real independent oracle accepted, changed content refused.');
}

function cumulativeCosts() {
  const evidence = require('../src/services/biologicalWorkerEvidence');
  const payload = { usage: { input_tokens: 400, output_tokens: 100, cached_input_tokens: 300, cost_usd: null },
    modelUsageAccounting: { scope: 'execution_run_measured_total', complete: true } };
  const observations = [{ event: { payload } }, { event: { payload } }];
  const run = { metrics: { tokens: 500, billableTokens: 200, cachedInputTokens: 300,
    costUsd: null, events: 2, latencyMs: 1 } };
  assert.equal(evidence.costs(observations, run)[0].quantity, 200);
  assert.equal(evidence.costs(observations, run)[1].quantity, null);
  assert.equal(evidence.accounting(observations, run).consistent, true,
    'a repeated execution total cannot be charged twice');
}

function reviewedHome() {
  const { buildRuntimeEnvironment } = require('../src/services/agentProcessOutcome');
  const environment = buildRuntimeEnvironment({ GENOS_PERSISTENT_CODEX_HOME: '/reviewed/codex-home',
    GENOS_SECRET_KEY: 'must-not-be-forwarded' }, '/workspace', false);
  assert.equal(environment.GENOS_PERSISTENT_CODEX_HOME, '/reviewed/codex-home');
  assert.equal(environment.GENOS_SECRET_KEY, undefined);
}

function experimentalCosts() {
  const receipt = { costs: [{ register: 'worker_provider_billing', unit: 'USD', quantity: null },
    { register: 'worker_llm_tokens', unit: 'token', quantity: 3 }], accounting: { consistent: true } };
  const budget = { tokens: 10, costUsd: null, latencyMs: 1000, accountingMode: 'experimental_tokens_duration' };
  const assess = require('../src/services/biologicalWorkerEvidence').budgetAssessment;
  assert.equal(assess(receipt, { budget }).satisfied, true);
  assert.equal(assess(receipt, { budget }).costUsdMeasured, false);
  assert.equal(assess(receipt, { budget: { ...budget, accountingMode: undefined, costUsd: 1 } }).satisfied, false);
  receipt.costs[1].quantity = null;
  assert.equal(assess(receipt, { budget }).satisfied, false, 'experimental mode still requires observed tokens');
}

async function refusesUnsatisfiedText() {
  const value = await fixture.fixture({ 'brief.txt': 'A fictional narrative song.' });
  try {
    const ctx = await context(value), evidenceReport = report();
    oracle.canonicalize(ctx, { payload: { evidenceReport } });
    evidenceReport.workerArtifact.content.candidate = 'A different candidate with none of the required elements.';
    const payload = { executionRunId: ctx.executionRun.id, evidenceReport, usage: { tokens: 3, cost_usd: 0.01 } };
    await execution.recordExecutionEvent(ctx.db, ctx.agentId, { id: 'refuted-evidence',
      eventType: 'EVIDENCE_REPORT', timestamp: new Date().toISOString(), payload });
    const event = { id: 'refuted-completed', eventType: 'AGENT_COMPLETED',
      timestamp: new Date().toISOString(), payload: structuredClone(payload) };
    await oracle.prepare(ctx, event);
    const result = await execution.recordExecutionEvent(ctx.db, ctx.agentId, event);
    assert.equal(result.run.status, 'blocked');
    assert.equal(result.biologicalReceipt.result.verified, false);
    assert.equal(require('../src/services/biologicalWorkerReceiptService').semanticProofAccepted({
      proof: { attestation: { value: { accepted: true, domain: 'worker_artifact' } } }
    }), false, 'a structural artifact proof must remain insufficient');
  } finally { await fixture.close(value); }
}

async function terminalRefusal() {
  const statuses = [], failures = [];
  const event = { id: 'rejected-terminal', eventType: 'AGENT_COMPLETED' };
  const state = { missionDomainState: {}, pendingTerminalStatuses: new Map([
    [event.id, { nextStatus: 'completed', currentTask: 'Done' }]
  ]) };
  const ctx = { state, agentId: 'refused-author', executionRun: { id: 'refused-run' },
    dispatchedAgent: { execution_mode: 'worker' }, haltRuntime: () => {},
    emitTracked: (...args) => {
      const [eventType, action, detail, payload] = args;
      const failed = { id: 'failure-event', eventType, action, detail, payload };
      failures.push(failed); return failed;
    }, flushTelemetry: async () => ({ flushed: true }),
    updateAgent: async (id, status) => statuses.push(status) };
  require('../src/services/orchestratorEventFailure').record(ctx, event, Error('Native proof refused'));
  state.executionQueue = new Promise(resolve => setTimeout(() => { statuses.push('running'); resolve(); }, 20));
  await require('../src/services/agentTerminalStatusService').settle({ ctx, event });
  await state.executionQueue;
  assert.deepEqual(statuses, ['running', 'error']);
  assert.equal(failures[0].eventType, 'AGENT_FAILED');
  assert.equal(failures[0].payload.rejectedEventId, event.id);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
