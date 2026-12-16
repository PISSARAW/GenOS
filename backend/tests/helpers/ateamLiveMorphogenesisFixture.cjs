'use strict';
const base = require('./missionProtocolsMorphFixture');
const gqel = require('./gqelProgressFixture.cjs');
const { buildWorkerMission } = require('../../src/services/orchestratorDispatchService');
const teams = require('../../src/services/aTeam/aTeamRuntime');

async function create(options = {}) {
  const ctx = await base.create();
  try { return await setup(ctx, options); }
  catch (error) { await ctx.close(); throw error; }
}

async function setup(ctx, options) {
  const { db } = ctx;
  ctx.fixtureBudget = options.workerBudget || 10000;
  if (options.parallel) {
    ctx.qualityRuntime = { finalArtifactMemberId: 'final' };
    ctx.task = 'Calculate twice the sum of 2, 3, 5 and 7 plus the independent sum of 11 and 13.';
  }
  const lease = await require('../../src/services/missionIdentityService').attachOrchestrator(db, {
    missionId: ctx.missionId, agentId: ctx.agentId });
  const quality = options.automatic ? gqel.contract({ maxIterations: 2, domain: 'generic',
    mission: 'Integrate a checked domain dossier.', budgetMaxTokens: options.qualityBudget || 60000 })
    : gqel.contract({ maxIterations: 2, minBodyWords: 40, budgetMaxTokens: 60000 });
  const contractRecord = await require('../../src/services/strategyContractService').saveContract(db, {
    agentId: ctx.agentId, problem: ctx.task || 'Write a full creative draft and integrate quality evidence.' });
  const source = mission(ctx, { id: 'live-author', role: options.kind || 'literary_author', kind: options.kind, quality, lease });
  const target = mission(ctx, { id: 'live-final', role: options.kind || 'dramaturg', kind: options.kind, quality, lease });
  for (const worker of [source, target]) await addActor(ctx, worker);
  const actors = { ...ctx, source, target, contractRecord, quality, lease };
  if (options.parallel) return parallelTeam(actors, options);
  const executionRun = await startWorker(actors, source);
  const completed = await finishWorker(actors, source, { executionRun, options });
  return formTeam({ ...actors, sourceRunId: executionRun.id, report: completed.report }, options,
    [member(source, 'author', []), member(target, 'final', ['author'])]);
}

async function parallelTeam(ctx, options) {
  const additional = ['independent', 'integrator'].map(name => mission(ctx, { id: 'live-' + name,
    kind: options.kind, role: options.kind, quality: ctx.quality, lease: ctx.lease }));
  for (const worker of additional) await addActor(ctx, worker);
  const actors = [ctx.source, ctx.target, ...additional];
  return formTeam({ ...ctx, actors }, options, [member(ctx.source, 'author', []),
    member(ctx.target, 'intermediate', ['author']), member(additional[0], 'independent', []),
    member(additional[1], 'final', ['intermediate', 'independent'])]);
}

async function startWorker(ctx, source) {
  const { db, contractRecord } = ctx;
  const executionRun = await require('../../src/services/strategyExecutionService').createExecutionRun(db, {
    agentId: source.agentId, missionId: ctx.missionId, contractRecord,
    budget: { tokens: ctx.fixtureBudget, costUsd: 1, latencyMs: 300000 } });
  await require('../../src/services/missionEnvelopeAuthority').seal({ db, agentId: source.agentId,
    normalizedMission: source, executionRun, contractRecord, executable: process.execPath });
  return executionRun;
}

async function finishWorker(ctx, source, { executionRun, options }) {
  const { db, quality } = ctx;
  const { result, report } = await qualityResult({ options, quality, kind: source.workerKind });
  if (options.handoffs) report.handoffEvaluations = options.handoffs;
  report.qualityElevationReceipt = await require('../../src/services/qualityElevation/qualityReceiptService')
    .issueQualityReceipt({ db, worker: source, result, executionRunId: executionRun.id,
      artifact: report.workerArtifact, report });
  const tokens = result.session.budget.tokens;
  if (options.processResult) {
    await recordCompletion(db, source, { executionRun, report, tokens, processResult: options.processResult });
  } else {
    await db.run("UPDATE strategy_execution_runs SET status='completed',metrics_json=?,completed_at=CURRENT_TIMESTAMP WHERE id=?",
      JSON.stringify({ tokens, billableTokens: tokens }), executionRun.id);
  }
  await db.run("UPDATE agents SET status='completed',runtime_pid=NULL WHERE id=?", source.agentId);
  await db.run('INSERT INTO telemetry_events(agent_id,event_type,action,detail,payload_json) VALUES(?,?,?,?,?)',
    source.agentId, 'EVIDENCE_REPORT', 'VALIDATE_EVIDENCE', 'Synthetic quality source for actual native transition.',
    JSON.stringify({ executionRunId: executionRun.id, evidenceReport: report }));
  return { report, tokens: result.session.budget.tokens };
}

async function recordCompletion(db, worker, data) {
  const { executionRun, report, tokens, processResult } = data;
  const saved = await require('../../src/services/strategyExecutionService').recordExecutionEvent(db, worker.agentId, {
    eventType: 'AGENT_COMPLETED', timestamp: new Date().toISOString(), action: 'COMPLETE',
    detail: 'Deterministic arithmetic child exited successfully. Quality review is synthetic.',
    payload: { executionRunId: executionRun.id, evidenceReport: report, processResult,
      usage: { tokens, billableTokens: tokens } }
  });
  if (saved?.run?.status !== 'completed') throw new Error(JSON.stringify({
    worker: worker.agentId, status: saved?.run?.status, reason: saved?.reason, guardrail: saved?.guardrailReason
  }));
  await require('../../src/services/missionEnvelopeAuthority').assertCompletedRunEvidence(db,
    { agentId: worker.agentId, runId: executionRun.id });
}

async function formTeam(ctx, options, members) {
  const { db, quality } = ctx;
  const formed = await teams.createRun({ db, missionId: ctx.agentId, idempotencyKey: 'live-morph-test',
    goal: ctx.task || 'Integrate a checked creative draft.',
    qualityElevation: quality,
    ...(options.parallel ? { requiredCapabilities: [{ capability: 'arithmetic', weight: 1 }] } : {}),
    qualityRuntime: { finalArtifactMemberId: 'final' }, status: 'RUNNING', phase: 'EXECUTION',
    adaptiveMorphogenesis: options.automatic ? { version: 2, mode: 'automatic', requireTransition: options.requireTransition !== false,
      ...(options.barrierMs === undefined ? {} : { barrierMs: options.barrierMs }),
      ...(options.pressureRatio ? { budgetPressureRatio: options.pressureRatio } : {}) } : {
      version: 1, afterMember: 'author', targetMember: 'final', requireTransition: options.requireTransition !== false,
      replacement: { role: 'literary_author', missionAppend: 'Integrate the observed quality repair.' } },
    execution: { organizationPolicy: { variant: 'pipeline' }, runtimeMissionId: ctx.missionId },
    members: options.parallel ? members.map(item => ({ ...item, capabilities: ['arithmetic'] })) : members });
  const claimed = await teams.claimExecution({ db, teamRunId: formed.run.teamRunId, ownerId: ctx.agentId });
  const prepared = await require('../../src/services/aTeam/adaptation/liveMorphogenesisPreparation').prepare({
    db, run: claimed.run, parent: { workspace_id: 'morph-ws' } });
  const observed = await require('../../src/services/aTeam/execution/workGraphExecutionService').observeExecution({
    db, run: prepared, plan: { members: prepared.members }, expired: false });
  return { ...ctx,
    run: await require('../../src/services/aTeam/teamRunStore').load(db, prepared.teamRunId), observed,
    runnerToken: claimed.token };
}

function mission(ctx, input) {
  return buildWorkerMission({ agentId: input.id, role: input.role, workerKind: input.kind || 'creative_worker',
    orchestratorAgentId: ctx.agentId, missionId: ctx.missionId, prompt: ctx.task || 'Write and revise a complete fiction.',
    workerAssignment: input.kind === 'specialist' ? { specialtyNiche: 'fixture_domain' } : null,
    workspaceId: 'morph-ws', workspaceRoot: ctx.root + '/workspace', timeoutMs: 300000,
    missionExecutionAuthority: input.lease, executionBudget: { tokens: ctx.fixtureBudget, costUsd: 1, latencyMs: 300000 },
    qualityElevation: input.quality, qualityRuntime: ctx.qualityRuntime });
}

async function addActor(ctx, worker) {
  await ctx.db.run(`INSERT INTO agents(id,name,role,status,execution_mode,parent_agent_id,workspace_id,metadata_json)
    VALUES(?,?,?,'idle','worker',?,'morph-ws',?)`, worker.agentId, worker.role, worker.role,
    ctx.agentId, JSON.stringify({ workerKind: worker.workerKind, workerContract: worker.workerContract }));
  await require('../../src/services/missionIdentityService').attachAgent(ctx.db, {
    missionId: ctx.missionId, agentId: worker.agentId, role: worker.role });
}

function member(worker, memberId, dependsOn) {
  return { memberId, workerId: worker.agentId, agentId: worker.agentId,
    domain: memberId, subSystem: memberId, role: worker.role, workerKind: worker.workerKind,
    workerAssignment: worker.workerAssignment,
    dependsOn, mission: worker.prompt, executionBudgetTokens: worker.executionBudget.tokens, status: 'ACTIVE' };
}

module.exports = { create, mission, startWorker, finishWorker };

async function qualityResult({ options, quality, kind }) {
  const state = { options, kind, calls: 0, report: null };
  const reviewers = options.automatic ? [gqel.reviewer((checks, data) => {
    if (data.artifact.includes('INCOMPLETE')) checks.checks[0].verdict = 'fail';
    return checks;
  })] : [gqel.reviewer()];
  if (options.usageInputTokens) for (const reviewer of reviewers) {
    const original = reviewer.review;
    reviewer.review = async request => ({ ...await original(request),
      usage: { inputTokens: options.usageInputTokens, outputTokens: 20 } });
  }
  const result = await gqel.execute({ contract: quality, planScenes: false, reviewers,
    generator: async () => generated(state) });
  if (!result.promoted) throw Error('Synthetic source quality failed.');
  return { result, report: state.report };
}

function generated(state) {
  const { options, kind } = state;
  const bad = ++state.calls === 1 && !options.noDefect;
  const body = options.automatic ? (bad ? 'INCOMPLETE source dossier.' : 'Complete checked source dossier with supplied facts.')
    : bad ? gqel.BAD : Array(4).fill(gqel.GOOD).join('\n\n');
  const report = state.report = syntheticReport(kind, !bad && options.body ? options.body : body);
  return gqel.reply(require('../../src/services/qualityElevation/workerQualityContractEnforcer')
    .extractTargetContent(report, report.workerArtifact), options.usageInputTokens
    ? { usage: { inputTokens: options.usageInputTokens, outputTokens: 20 } } : {});
}

function syntheticReport(kind, body) {
  const type = require('../../src/services/agents/workerKindService').kindDefinition(kind).artifact;
  const contents = { creative_candidate: { candidate: body, assumptions: ['Synthetic fixture.'], falsificationTest: 'Compare rubric.' },
    synthesis_dossier: { synthesis: body, sources: ['mission'], disagreements: [] },
    dossier: { claims: [{ statement: body, evidence: ['mission'] }] } };
  return { outcome: 'success', claims: [{ statement: 'Synthetic controller qualification source.', evidence: ['test://source'] }],
    workerArtifact: { type, content: contents[type], provenance: { sourceRefs: ['mission'] } } };
}
