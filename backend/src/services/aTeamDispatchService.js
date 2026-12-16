'use strict';

/**
 * @file aTeamDispatchService.js
 * @description Dispatch orchestration for the A-Team. It composes the team,
 * builds the deterministic stage plan, launches the independent producers and
 * detaches a stage runner that promotes the consumer stages once their
 * dependencies are terminal. Kept out of orchestratorActions so that file stays
 * within the line budget.
 */
const path = require('path');
const { spawn } = require('child_process');
const transport = require('../../bin/detachedSpawn.cjs');
const workerGarage = require('./workerGarageService');
const aTeamCoordination = require('./aTeamCoordinationService');
const aTeamService = require('./aTeamService');
const aTeamStageScheduler = require('./aTeamStageScheduler');
const aTeamRuntime = require('./aTeam/aTeamRuntime');
const { prepareDispatchPolicy } = require('./aTeam/dispatchPolicyService');
const { emit } = require('./agentOrchestrationState');
const topologyWorkerKinds = require('./topologyWorkerKindService');
const { alignTeamOrganization } = require('./aTeam/variantOrganizationAlignment');
const dynamicOrganization = require('./dynamicOrganizationService');
const { withRunnerLease } = require('./aTeam/execution/runnerLeaseService');

function stageRunnerPath() {
  return path.resolve(__dirname, '../../bin/genos-ateam-stage-runner.cjs');
}

async function spawnStageRunner({ context, plan, parentWorkspaceRoot, skipWorkerIds, runnerToken }) {
  const payload = {
    plan,
    teamRunId: plan.planId,
    runnerToken,
    bridgePath: context.bridgePath,
    repoRoot: context.repoRoot,
    request: context.request,
    parentWorkspaceRoot,
    skipWorkerIds: [...new Set([
      ...plan.members.filter((member) => member.pipelineStage === 0).map((member) => member.workerId),
      ...(Array.isArray(skipWorkerIds) ? skipWorkerIds : [])
    ])],
    pollMs: 500,
    timeoutMs: Number(context.request.timeoutMs) || 15 * 60 * 1000
  };
  const runner = spawn(process.execPath, [stageRunnerPath(), ...transport.toSpawnArgs(JSON.stringify(payload))], {
    cwd: context.repoRoot,
    detached: true,
    windowsHide: true,
    stdio: 'ignore'
  });
  await transport.waitForSpawn(runner);
  runner.unref();
  return runner;
}

function readSubSystems(request) {
  const raw = request.sub_systems || request.subsystems || request.domains;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') return raw.split(',').map((value) => value.trim()).filter(Boolean);
  return [];
}

function requestedSuccessCriteria(request) {
  return request.success_criteria || request.successCriteria || request.acceptance_criteria || request.acceptanceCriteria;
}

function firstTruthy(values) {
  return values.find(Boolean);
}

function requireReadyTeam(readiness) {
  if (readiness.ready) return;
  throw Object.assign(new Error(`A-Team is not ready: ${readiness.blockers.join(', ')}.`), {
    code: 'A_TEAM_NOT_READY', readiness
  });
}

function requireParentWorkspace(parent) {
  if (parent?.workspace_id) return;
  throw Object.assign(new Error('A-Team dispatch requires an orchestrator workspace: pass an absolute workspace_root so the mission can bind one before workers spawn.'), {
    code: 'A_TEAM_PARENT_WORKSPACE_REQUIRED'
  });
}

function emitImmediateCompletion({ runner, orchestratorId, planId }) {
  if (!runner) emit(orchestratorId, 'A_TEAM_STAGES_COMPLETED', 'SCHEDULE_STAGES', 'A-Team has no deferred stages.', { planId }, 'info');
}

async function dispatchTeam({ db, context, parent, launchWorker }) {
  requireRequestedMultiteamExecutor(context);
  requireParentWorkspace(parent);
  const setup = await prepareDispatch({ db, context });
  setup.finalArtifactOutput = require('./qualityElevation/qualityFinalDelivery').contract(context.request, parent.workspace_root);
  const canonical = await createCanonicalRun(setup);
  if (shouldReturnExisting(canonical)) {
    const response = existingRunResponse(context, canonical, setup.team);
    Object.assign(response.aTeam, await require('./aTeam/resumeNativeClosure').resume({ db, context, run: canonical.run }));
    return { ...response, delivery: await require('./qualityElevation/qualityFinalDelivery').resume(db, canonical.run) };
  }
  const activeRun = await advanceRunToExecution(db, canonical.run);
  const execution = await aTeamRuntime.claimExecution({ db, teamRunId: activeRun.teamRunId, ownerId: context.orchestratorId });
  if (!execution.claimed) return existingRunResponse(context, { run: execution.run }, setup.team);
  return require('./aTeam/execution/dispatchAttemptService').run({ db,
    teamRunId: activeRun.teamRunId, token: execution.token, orchestratorId: context.orchestratorId },
  () => launchDispatch({ setup, activeRun: execution.run, runnerToken: execution.token, context, parent, launchWorker }));
}

async function prepareDispatch({ db, context }) {
  const request = context.request || {};
  const morphology = require('./aTeam/morphologyPlanning').plan(request);
  const garage = await workerGarage.state(db, context.orchestratorId);
  const projectGoal = firstTruthy([request.project_goal, request.projectGoal, request.goal, request.mission, context.task]);
  const team = aTeamCoordination.composeTeam({
    projectGoal,
    subSystems: readSubSystems(request),
    assignedRoles: firstTruthy([request.assigned_roles, request.assignedRoles, request.roles]),
    modelTiers: firstTruthy([request.model_tiers, request.modelTiers]),
    dependencies: firstTruthy([request.dependencies, request.depends_on, request.dependsOn]),
    successCriteria: requestedSuccessCriteria(request),
    available: await reusableCapacity(db, context, garage.available)
  });
  const workerAssignments = workerAssignmentsFor(request, team.members);
  const applyContracts = (members) => members.map(m => ({
    ...m,
    methodContract: m.methodContract || request.methodContract || null,
    workerArtifactContract: m.workerArtifactContract ?? request.workerArtifactContract ?? null
  }));
  team.members = topologyWorkerKinds.applyTopologyWorkerKinds('a_team', applyContracts(inferTeamRoles(team.members)), workerAssignments);
  const policy = prepareDispatchPolicy({
    mission: { ...request, goal: projectGoal }, members: team.members,
    totalBudget: requestedTokenBudget(request)
  });
  requireExecutableVariant(policy.policy, context);
  team.members = policy.members;
  team.members = topologyWorkerKinds.applyTopologyWorkerKinds('a_team', team.members, workerAssignments);
  team.executionPolicy = policy.policy;
  alignTeamOrganization(team, policy.policy, {
    goal: projectGoal, successCriteria: requestedSuccessCriteria(request), availableSlots: garage.available
  });
  request.organization = team.organization;
  request.coordinationPolicy = {
    variant: policy.policy.variant, communicationCadence: policy.policy.communication
  };
  requireReadyTeam(team.readiness);
  const adaptiveMorphogenesis = require('./aTeam/adaptation/liveMorphogenesisPolicy').configure(request, team.members);
  return { db, request, garage, projectGoal, team, context, morphology, adaptiveMorphogenesis };
}

function requireRequestedMultiteamExecutor(context) {
  const request = context.request || {};
  if (request.variant !== 'multiteam') return;
  requireMultiteamExecutor(context);
}

function requireExecutableVariant(policy, context) {
  if (policy.variant !== 'multiteam') return;
  requireMultiteamExecutor(context);
}

function requireMultiteamExecutor(context) {
  if (context.request?.background === false && typeof context.executeTeam === 'function') return;
  throw Object.assign(new Error('Multiteam dispatch requires a verified sub-run executor.'), {
    code: 'ATEAM_MTS_EXECUTOR_REQUIRED'
  });
}

async function reusableCapacity(db, context, available) {
  const request = context.request || {};
  const key = request.idempotencyKey || request.requestId || context.requestId || context.orchestratorId;
  const runId = aTeamRuntime.stableId('ateam', context.orchestratorId + ':' + key);
  const run = await require('./aTeam/teamRunStore').load(db, runId);
  if (!run) return available;
  const reusable = await workersAlreadyPresent(db, run.members);
  return available + reusable.size;
}

function inferTeamRoles(members) {
  return members.map((member) => member.role ? member : {
    ...member,
    role: member.subSystem || member.domain || member.label
      ? `${member.subSystem || member.domain || member.label}_specialist`
      : 'independent_solver'
  });
}

function workerAssignmentsFor(request, members) {
  return require('./aTeam/dispatchWorkerAssignments').resolve(request, members);
}

function requestedTokenBudget(request) {
  const budget = request.execution_budget || request.executionBudget || {};
  const tokens = budget.tokens ?? request.max_tokens ?? request.maxTokens;
  return Number.isFinite(Number(tokens)) ? Number(tokens) : null;
}

async function createCanonicalRun(setup) {
  await require('./aTeam/dispatchModelBudget').attach(setup);
  const { db, request, projectGoal, team, context } = setup;
  return aTeamRuntime.createRun({
    db,
    idempotencyKey: request.idempotencyKey || request.requestId || context.requestId || context.orchestratorId,
    missionId: context.orchestratorId,
    goal: projectGoal, ...require('./qualityElevation/qualityMissionContract').qualityMissionFields(request),
    adaptiveMorphogenesis: setup.adaptiveMorphogenesis,
    finalArtifactOutput: setup.finalArtifactOutput,
    relationalPolicy: require('./aTeam/relational/teamRelationalPolicy').normalize(request.relationalPolicy),
    ...require('./missionMechanismsService').canonicalFields(request),
    successCriteria: requestedSuccessCriteria(request) || [],
    organization: team.organization,
    execution: { runnerLease: null, organizationPolicy: team.executionPolicy, morphology: setup.morphology,
      ...(context.missionId ? { runtimeMissionId: context.missionId } : {}) },
    requiredCapabilities: [...new Set(team.members.flatMap((member) => member.capabilities || []))].map((capability) => ({ capability, weight: 1 })),
    status: 'READY',
    phase: 'PREBRIEF',
    members: team.members.map((member) => ({ ...member, mission: require("./aTeam/execution/teamEvidenceService").executionMission(member, requestedSuccessCriteria(request) || []) }))
  });
}

function shouldReturnExisting(canonical) {
  return !canonical.created && !['FORMING', 'READY', 'RUNNING'].includes(canonical.run.status);
}

async function launchDispatch({ setup, activeRun, runnerToken, context, parent, launchWorker }) {
  const { team, garage, projectGoal } = setup;
  const plan = aTeamStageScheduler.stagePlanFor({ orchestratorId: context.orchestratorId, members: activeRun.members, planId: activeRun.teamRunId });
  plan.members = topologyWorkerKinds.applyTopologyWorkerKinds('a_team', inferTeamRoles(plan.members));
  await dynamicOrganization.changeOrganization(setup.db, {
    orchestratorId: context.orchestratorId, organization: team.organization,
    reason: `A-Team '${activeRun.teamRunId}' activated its execution topology.`,
    changedBy: context.orchestratorId
  });
  await persistPlannedWorkers({ db: setup.db, context, parent, members: plan.members });
  await require('./aTeam/adaptation/liveMorphogenesisPreparation').prepare({ db: setup.db, run: activeRun, context, parent });
  const existingWorkerIds = await workersAlreadyPresent(setup.db, plan.members);
  // Independent producers start now; the detached runner waits for them before
  // launching the consumer stages.
  const stageZero = stageZeroMembers(activeRun, plan, existingWorkerIds);
  const accepted = await withRunnerLease({ db: setup.db, teamRunId: activeRun.teamRunId, runnerToken },
    () => require('./aTeam/execution/initialWorkerLaunch').launch({ db: setup.db, context,
      members: stageZero, parent, launchWorker }));
  if (context.request.background === false) {
    const terminal = await executeForegroundTeam({ setup, activeRun, runnerToken, context, parent, launchWorker, plan, existingWorkerIds });
    await aTeamRuntime.releaseExecution({ db: setup.db, teamRunId: activeRun.teamRunId, token: runnerToken });
    emit(context.orchestratorId, terminal.accepted ? 'A_TEAM_STAGES_COMPLETED' : 'A_TEAM_STAGES_FAILED',
      'VALIDATE_INTEGRATION', 'A-Team run finished: ' + terminal.status, terminal, terminal.accepted ? 'info' : 'warning');
    if (!terminal.accepted) throw terminalFailure(terminal);
    const closure = context.missionId ? await require('./publicTopologyCompletionService').complete({
      db: setup.db, context, mode: 'a_team', sessionId: activeRun.teamRunId, members: plan.members
    }) : null;
    return terminalResponse({ context, activeRun, setup, team, plan, accepted, terminal, closure });
  }
  const runner = await (context.startAteamRunner || spawnStageRunner)({ context, plan, parentWorkspaceRoot: parent.workspace_root, skipWorkerIds: [...existingWorkerIds], runnerToken });
  if (!runner) await aTeamRuntime.releaseExecution({ db: setup.db, teamRunId: activeRun.teamRunId, token: runnerToken });
  emitImmediateCompletion({ runner, orchestratorId: context.orchestratorId, planId: plan.planId });
  return {
    orchestratorId: context.orchestratorId,
    aTeam: {
      status: 'accepted',
      teamRunId: activeRun.teamRunId,
      workGraphId: activeRun.workGraphId,
      runRevision: activeRun.revision,
      projectGoal,
      capacity: workerGarage.MAX_ACTIVE_WORKERS,
      organization: team.organization,
      teamContractVersion: team.teamContract.version,
      teamContractHash: team.teamContract.contractHash,
      executionPolicy: activeRun.execution?.organizationPolicy || null,
      readiness: team.readiness,
      capabilityContract: team.capabilityContract,
      capabilityAudit: team.capabilityAudit,
      workerPlan: topologyWorkerKinds.workerPlanFor(plan.members),
      planId: plan.planId,
      stages: aTeamService.planStages(team.members).stages,
      stageRunnerPid: runner ? runner.pid : null,
      handoffs: team.handoffs.length,
      members: accepted
    }
  };
}

function stageZeroMembers(run, plan, existing) {
  if (run.execution?.organizationPolicy?.variant === 'multiteam') return [];
  return plan.members.filter((member) => member.pipelineStage === 0
    && !existing.has(member.workerId));
}

async function executeForegroundTeam(input) {
  const execute = input.context.executeAteamRun
    || require('./aTeam/execution/teamExecutionService').executeTeamRun;
  const skipWorkerIds = [...new Set([...input.plan.members.filter((member) => member.pipelineStage === 0)
    .map((member) => member.workerId), ...input.existingWorkerIds])];
  return execute({
    db: input.setup.db, teamRunId: input.activeRun.teamRunId, runnerToken: input.runnerToken,
    orchestratorId: input.context.orchestratorId, executeTeam: input.context.executeTeam,
    plan: input.plan, options: { skipWorkerIds, pollMs: 500,
      timeoutMs: Number(input.context.request.timeoutMs) || 15 * 60 * 1000 },
    launch: (member) => input.launchWorker({ db: input.setup.db, context: input.context, member,
      index: member.index + 1, parent: input.parent, suppliedWorkerId: member.workerId }),
    onBlocked: (member, reason) => input.setup.db.run("UPDATE agents SET status = 'blocked', current_task = ? WHERE id = ?", JSON.stringify(reason), member.workerId)
  });
}

function terminalFailure(terminal) {
  return Object.assign(new Error(`A-Team terminal failure: ${terminal.status}.`), {
    code: 'A_TEAM_TERMINAL_FAILURE', teamRunId: terminal.teamRunId, terminal, exitCode: 2,
    stdoutEnvelope: require('./aTeam/dispatchFailureEnvelope').build(terminal)
  });
}

function terminalResponse(input) {
  return { orchestratorId: input.context.orchestratorId, aTeam: {
    status: input.terminal.status.toLowerCase(), terminal: true, accepted: true,
    ...input.closure,
    teamRunId: input.activeRun.teamRunId, workGraphId: input.activeRun.workGraphId,
    runRevision: input.activeRun.revision, projectGoal: input.setup.projectGoal,
    organization: input.team.organization, planId: input.plan.planId, members: input.accepted,
    result: input.terminal
  } };
}

async function workersAlreadyPresent(db, members) {
  const rows = await Promise.all(members.map(async (member) => {
    const row = await db.get('SELECT id, status FROM agents WHERE id = ?', member.workerId);
    return row && row.status !== 'idle' ? member.workerId : null;
  }));
  return new Set(rows.filter(Boolean));
}

async function persistPlannedWorkers(input) {
  const { ensureTopologyWorker } = require('./topologyWorkerPersistenceService');
  await Promise.all(input.members.map((member) => ensureTopologyWorker(input.db, {
    workerId: member.workerId,
    parentId: input.context.orchestratorId,
    workspaceId: input.parent.workspace_id,
    isolationMode: input.parent.isolation_mode,
    modelTier: member.modelTier || input.parent.model_tier,
    name: member.name || member.label || member.role,
    role: member.role || 'worker',
    workerKind: member.workerKind,
    methodContract: member.methodContract,
    workerAssignment: member.workerAssignment, ...require('./qualityElevation/qualityMissionContract').qualityMissionFields(member),
    communicationRequired: requiresContinuousSync(member),
    allowBusyExisting: true,
    nicheDomain: member.nicheDomain || member.domain || member.subSystem || member.label,
    mission: member.mission || input.context.task
  })));
}

function requiresContinuousSync(member) {
  const cadence = member.communicationCadence ?? member.communication_cadence ?? '';
  return String(cadence).toUpperCase() === 'CONTINUOUS_SYNC';
}

async function advanceRunToExecution(db, run) {
  let current = run;
  if (current.status === 'FORMING') {
    current = await aTeamRuntime.transitionRun({ db, teamRunId: current.teamRunId, revision: current.revision, patch: { status: 'READY', phase: 'FORMATION' } });
  }
  if (current.phase === 'FORMATION') {
    current = await aTeamRuntime.transitionRun({ db, teamRunId: current.teamRunId, revision: current.revision, patch: { phase: 'PREBRIEF' } });
  }
  if (current.status === 'READY') {
    current = await aTeamRuntime.transitionRun({ db, teamRunId: current.teamRunId, revision: current.revision, patch: { status: 'RUNNING', phase: 'EXECUTION' } });
  }
  return current;
}

function existingRunResponse(context, canonical, team) {
  return {
    orchestratorId: context.orchestratorId,
    aTeam: {
      status: canonical.run.status.toLowerCase(),
      teamRunId: canonical.run.teamRunId,
      workGraphId: canonical.run.workGraphId,
      runRevision: canonical.run.revision,
      reused: true,
      organization: canonical.run.organization || team.organization,
      members: []
    }
  };
}

module.exports = { dispatchTeam, spawnStageRunner, readSubSystems, advanceRunToExecution,
  executeForegroundTeam, terminalFailure };
