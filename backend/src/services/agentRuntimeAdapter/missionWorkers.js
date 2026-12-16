const { createAutonomousWorkers } = require('../agentFleetService');
const { emit } = require('../agentOrchestrationState');
const userProgress = require('../userProgressService');
const { withTransaction } = require('../../db');
const trinityExperimentStore = require('../trinityExperimentStore');
const { hashWorkspace } = require('../trinitySnapshotService');
const trinityService = require('../trinityService');
const aTeamRuntime = require('../aTeam/aTeamRuntime');
const teamRunStore = require('../aTeam/teamRunStore');
const trinityHistoricalMemory = require('../trinityHistoricalMemoryService');
const { bindDispatchAssignments } = require('../morphogenesis/morphogenesisMissionBinding');

function emitTeamComposition(ctx, autonomousWorkers) {
  const { agentId, autonomyPlan } = ctx;
  if (autonomyPlan.aTeam?.activated && autonomousWorkers.length) {
    emit(agentId, 'A_TEAM_COMPOSED', 'COMPOSE_TEAM', `Composed an A-Team with ${autonomousWorkers.length} specialized members.`, {
      domains: autonomyPlan.aTeam.detectedDomains,
      members: autonomousWorkers.map((worker) => ({ workerId: worker.agentId, name: worker.name, role: worker.role }))
    }, 'info');
  }
}

function assertTrinitySnapshot(autonomousWorkers, snapshotHashes, selection) {
  if (autonomousWorkers.length !== require('../trinityWorldDesign').expectedWorlds(selection)) throw Object.assign(new Error('Trinity requires every planned isolated world.'), { code: 'TRINITY_WORLD_COUNT_INVALID' });
  if (new Set(snapshotHashes).size !== 1) throw Object.assign(new Error('Trinity worlds do not share an identical workspace snapshot.'), { code: 'TRINITY_SNAPSHOT_MISMATCH' });
}

function trinityBudgetPolicy(autonomyPlan, normalizedMission) {
  const initialRound = autonomyPlan.tokenPolicy.rounds?.initial || {};
  const perChamberTokens = Array.isArray(initialRound.workerTokens)
    ? initialRound.workerTokens
    : Array(3).fill(initialRound.perWorkerTokens || 0);
  const continuation = autonomyPlan.tokenPolicy.rounds?.continuation || {};
  return {
    totalTokens: autonomyPlan.tokenPolicy.total,
    perChamberTokens,
    continuationPerChamberTokens: continuation.workerTokens || [],
    adaptiveBudget: autonomyPlan.trinity.adaptiveBudget === true,
    maxLatencyMs: normalizedMission.executionBudget?.latencyMs || null,
    overflowBehavior: 'escalate'
  };
}

async function persistTrinityExperiment(db, input) {
  const { trinityMissionId, snapshotHashes, autonomyPlan, normalizedMission, autonomousWorkers, budgetPolicy } = input;
  await withTransaction(db, async (tx) => {
    const baseDesign = autonomyPlan.trinity.hypothesisDesign || trinityService.designHypotheses(normalizedMission.prompt || normalizedMission.currentTask || '', {
      ...(normalizedMission.trinityHypothesisDesign || {}),
      integrationChecks: normalizedMission.trinityIntegrationChecks,
      claimVerificationChecks: normalizedMission.trinityClaimVerificationChecks
    });
    baseDesign.variantSelection = { ...baseDesign.variantSelection,
      worldModelAssignments: require('../trinityWorldDesign').modelAssignments(autonomousWorkers.map((worker, index) => ({
        ...autonomyPlan.trinity.members[index], localModel: worker.localModel || autonomyPlan.trinity.members[index].localModel
      }))) };
    baseDesign.snapshotRoot = input.snapshotRoot;
    baseDesign.orchestratorId = input.orchestratorId;
    const design = await trinityHistoricalMemory.attach(tx, {
      domain: autonomyPlan.trinity.domain, experimentId: trinityMissionId, design: baseDesign
    });
    await trinityExperimentStore.create(tx, {
      id: trinityMissionId,
      missionId: trinityMissionId,
      domain: autonomyPlan.trinity.domain,
      snapshotHash: snapshotHashes[0],
      design,
      isolationPolicy: { sharedMemory: 'read-only-snapshot', communication: 'forbidden', provenanceTracking: 'full', randomSeedPerChamber: false },
      budgetPolicy
    });
    for (const [index, worker] of autonomousWorkers.entries()) {
      const member = autonomyPlan.trinity.members[index];
      await trinityExperimentStore.createWorld(tx, {
        id: `${trinityMissionId}_world_${index + 1}`,
        experimentId: trinityMissionId,
        mission: normalizedMission.prompt || normalizedMission.currentTask || 'Trinity mission',
        worldNumber: index + 1, name: worker.name, strategy: member.role, chamber: member.chamber,
        status: 'running', agentId: worker.agentId, snapshotHash: snapshotHashes[index], workspaceRoot: worker.workspaceRoot
      });
    }
  });
}

async function tagCounterfactualBranches(input) {
  const { db, orchestratorId, missionId, workers, members } = input;
  try {
    const rollout = require('../counterfactualRolloutService');
    await rollout.planRollout({
      db,
      orchestratorId,
      missionId,
      candidates: workers.map((worker, index) => {
        const member = (members || [])[index] || {};
        return {
          branchId: `${missionId}_world_${index + 1}`,
          actionId: worker.agentId,
          action: member.role || worker.role || 'world',
          hypothesis: member.strategy || member.chamber || null
        };
      })
    });
  } catch (_) {}
}

async function launchTrinityWorlds(ctx, autonomousWorkers) {
  const { db, agentId, normalizedMission, autonomyPlan } = ctx;
  if (!(autonomyPlan.trinity?.activated && autonomousWorkers.length)) return;
  const snapshotHashes = await Promise.all(autonomousWorkers.map((worker) => hashWorkspace(worker.workspaceRoot)));
  assertTrinitySnapshot(autonomousWorkers, snapshotHashes, autonomyPlan.trinity.variantSelection);
  const executionRunId = ctx.executionRun?.id;
  if (!executionRunId) {
    throw Object.assign(new Error('Trinity requires a persisted execution run id.'), { code: 'TRINITY_EXECUTION_RUN_REQUIRED' });
  }
  const trinityMissionId = `trinity_${agentId}_${executionRunId}`;
  await require('../missionIdentityService').create(db, {
    missionId: trinityMissionId,
    objective: normalizedMission.prompt || normalizedMission.currentTask || 'Trinity comparison mission',
    orchestratorAgentId: agentId
  });
  autonomyPlan.trinity.missionId = trinityMissionId;
  autonomyPlan.trinity.experimentId = trinityMissionId;
  await tagCounterfactualBranches({ db, orchestratorId: agentId, missionId: trinityMissionId, workers: autonomousWorkers, members: autonomyPlan.trinity.members });
  const snapshot = await require('../trinitySealedSnapshot').seal({ repoRoot: normalizedMission.workspaceRoot, source: autonomousWorkers[0].workspaceRoot, missionId: trinityMissionId });
  if (snapshot.hash !== snapshotHashes[0]) throw Object.assign(new Error('Trinity sealed snapshot differs from initial worlds.'), { code: 'TRINITY_SNAPSHOT_MISMATCH' });
  await persistTrinityExperiment(db, {
    trinityMissionId, snapshotHashes, autonomyPlan, normalizedMission, autonomousWorkers,
    snapshotRoot: snapshot.root, orchestratorId: agentId,
    budgetPolicy: trinityBudgetPolicy(autonomyPlan, normalizedMission)
  });
  await require('../trinityWorkerCellBridge').bindWorkers(db, { workers: autonomousWorkers, missionId: trinityMissionId,
    orchestratorId: agentId });
  emit(agentId, 'TRINITY_LAUNCHED', 'COMPOSE_TRINITY', 'Launched every planned isolated Trinity comparison world.', {
    missionId: trinityMissionId,
    worlds: autonomousWorkers.map((worker, index) => ({ workerId: worker.agentId, worldNumber: index + 1, strategy: autonomyPlan.trinity.members[index].role }))
  }, 'info');
}

function emitWorkerCreations(agentId, autonomousWorkers) {
  for (const worker of autonomousWorkers) {
    emit(agentId, 'AUTONOMOUS_WORKER_CREATED', 'FORK', `Created autonomous worker '${worker.name}'.`, { workerId: worker.agentId, role: worker.role, tokenBudget: worker.executionBudget.tokens });
  }
}

function reportWorkerDispatch(ctx, autonomousWorkers) {
  if (autonomousWorkers.length) {
    userProgress.report({
      orchestratorId: ctx.agentId,
      phase: 'working',
      message: `The orchestrator dispatched ${autonomousWorkers.length} worker${autonomousWorkers.length === 1 ? '' : 's'}: ${autonomousWorkers.map((worker) => worker.name).join(', ')}.`,
      next: autonomousWorkers.map((worker) => worker.prompt.split('\n')[1] || worker.role),
      silent: ctx.silentUpdates
    });
  }
}

async function orchestrateAutonomousWorkers(ctx) {
  if (ctx.dispatchedAgent.execution_mode !== 'orchestrator') return [];
  const requested = Array.isArray(ctx.autonomyPlan?.dispatchWorkers) ? ctx.autonomyPlan.dispatchWorkers : [];
  let assignments = capAssignments(requested, ctx);
  if (ctx.normalizedMission.autonomousOrchestration === false) {
    emitDispatchDeferred(ctx, assignments);
    return [];
  }
  const bound = bindDispatchAssignments(ctx.autonomyPlan, assignments);
  assignments = bound.assignments;
  if (ctx.autonomyPlan.tokenPolicy?.rounds?.epochPreflight) {
    require('./missionWorkersEpochRegistration').emitEpochPreflight(ctx, bound);
  }
  if (bound.admissionBlocked) {
    emit(ctx.agentId, 'WORKER_RUNTIME_BUDGET_BLOCKED', 'BUDGET_GUARD',
      'Worker assignments exceed the available budget or runtime ceilings. No worker was dispatched.',
      bound.binding, 'warning');
    return [];
  } else if (bound.binding) {
    emit(ctx.agentId, 'MORPHOGENESIS_MISSION_DISPATCH_BOUND', 'DISPATCH_WORKERS',
      'Worker assignments were bound to the validated mission MorphologyGraph before dispatch.', bound.binding, 'info');
  }
  const autonomousWorkers = await dispatchSelectedWorkers(ctx, assignments);
  try {
    if (ctx.normalizedMission.missionId) {
      const identities = require('../missionIdentityService');
      for (const worker of autonomousWorkers) {
        await identities.attachAgent(ctx.db, { missionId: ctx.normalizedMission.missionId, agentId: worker.agentId, role: worker.role });
      }
    }
    emitDispatchReconciled(ctx, assignments, autonomousWorkers);
    await activateCreatedWorkers(ctx, autonomousWorkers);
    return autonomousWorkers;
  } catch (error) {
    await require('./workerPostCreationFailureCompensation').compensate({
      ctx, workers: autonomousWorkers, assignments, error
    });
    throw error;
  }
}

function capAssignments(requested, ctx) {
  const limit = Number(ctx.normalizedMission?.executionPolicy?.workerFanoutLimit);
  if (!Number.isFinite(limit) || limit < 0) return requested;
  if (ctx.autonomyPlan?.nativeMissionPlan || ctx.autonomyPlan?.aTeam?.activated) {
    return capNativeAssignments(requested, limit);
  }
  const capped = requested.slice(0, Math.floor(limit));
  if (ctx.autonomyPlan?.workerRoster?.exact === true
    && capped.length !== ctx.autonomyPlan.workerRoster.requestedWorkers) {
    throw Object.assign(new Error(`Exact worker request requires ${ctx.autonomyPlan.workerRoster.requestedWorkers} workers, above the regulated fan-out ${Math.floor(limit)}.`), {
      code: 'WORKER_CARDINALITY_UNSATISFIABLE', requestedWorkers: ctx.autonomyPlan.workerRoster.requestedWorkers,
      selectedWorkers: capped.length
    });
  }
  if (capped.length < requested.length) {
    emit(ctx.agentId, capped.length ? 'WORKER_FANOUT_CAPPED' : 'WORKER_FANOUT_BLOCKED', 'FANOUT_CAP',
      `Worker fan-out capped to ${capped.length} of ${requested.length} requested (valence posture).`,
      { requested: requested.length, dispatched: capped.length }, 'warning');
  }
  return capped;
}

function capNativeAssignments(requested, limit) {
  const peak = peakNativeStageSize(requested);
  if (peak > limit) throw Object.assign(new Error(
    `Native plan needs ${peak} concurrent worker(s), above the regulated fanout limit ${limit}.`), {
    code: 'NATIVE_OBJECTIVE_FANOUT_BLOCKED'
  });
  return limit === 0 ? [] : requested;
}

function peakNativeStageSize(assignments) {
  const counts = new Map();
  for (const assignment of assignments) {
    const stage = assignment.pipelineStage ?? 0;
    counts.set(stage, (counts.get(stage) || 0) + 1);
  }
  return Math.max(0, ...counts.values());
}

function emitDispatchSelected(ctx, assignments) {
  if (!assignments.length) return;
  emit(ctx.agentId, 'WORKER_DISPATCH_SELECTED', 'DISPATCH_WORKERS', `Selected ${assignments.length} worker assignment(s) for dispatch.`, {
    requestedWorkers: ctx.autonomyPlan.workers?.length || assignments.length,
    selectedWorkers: assignments.length,
    sourceActionId: ctx.workerDispatchActionId || null,
    assignments: assignments.map((assignment) => ({ label: assignment.label, role: assignment.role }))
  }, 'info');
}

async function dispatchSelectedWorkers(ctx, assignments) {
  ctx.workerDispatchActionId = await predictWorkerDispatch(ctx, assignments);
  emitDispatchSelected(ctx, assignments);
  let autonomousWorkers = [];
  try {
    autonomousWorkers = await createAutonomousWorkers(ctx.db, ctx.dispatchedAgent, {
      plan: ctx.autonomyPlan, mission: ctx.normalizedMission
    });
    assertWorkerDispatchMatches(assignments, autonomousWorkers, ctx.autonomyPlan);
    const cells = require('../autonomousWorkerCellBridge');
    if (!ctx.autonomyPlan.trinity?.activated) await cells.bind(ctx, autonomousWorkers);
    await observeWorkerDispatch(ctx, { status: 'created', workerIds: autonomousWorkers.map((worker) => worker.agentId),
      cellThreads: cells.receipts(autonomousWorkers) });
  } catch (error) {
    autonomousWorkers = Array.isArray(error.createdWorkers) ? error.createdWorkers : autonomousWorkers;
    await require('../autonomousWorkerCellBridge').fail(ctx, autonomousWorkers, error);
    await cleanupUnlaunchedWorkers(ctx, autonomousWorkers, error);
    await observeWorkerDispatch(ctx, { status: 'failed', code: error.code || 'worker_creation_error' });
    emitDispatchFailed(ctx, assignments, { workers: autonomousWorkers, error: error });
    throw error;
  }
  return autonomousWorkers;
}

async function predictWorkerDispatch(ctx, assignments) {
  if (!assignments.length || !ctx.executionRun?.id || !ctx.normalizedMission?.executionAuthorityRef) return null;
  const receipts = require('../bodyActionReceiptService');
  const actionId = receipts.actionId();
  await receipts.predict({ db: ctx.db, agentId: ctx.agentId, runId: ctx.executionRun.id,
    actionId, effectorId: 'worker_dispatch',
    prediction: { expected: 'workers_created', count: assignments.length } });
  await require('../efferenceCopyService').predict(ctx.db, ctx.agentId, {
    actionId, action: 'worker_dispatch',
    expectedTypes: ['WORKER_DISPATCH_RECONCILED', 'WORKER_DISPATCH_FAILED']
  }).catch((error) => console.error('[WorkerDispatch] Efference copy unavailable:', error.message));
  return actionId;
}

async function observeWorkerDispatch(ctx, outcome) {
  if (!ctx.workerDispatchActionId) return;
  await require('../bodyActionReceiptService').observe({ db: ctx.db, agentId: ctx.agentId,
    runId: ctx.executionRun.id, actionId: ctx.workerDispatchActionId,
    effectorId: 'worker_dispatch', outcome });
}

async function cleanupUnlaunchedWorkers(ctx, workers, error) {
  const cleanup = require('../agentWorkspaceLifecycleService').scheduleWorkspaceCleanup;
  await Promise.allSettled(workers.map(async (worker) => {
    await ctx.db.run(
      "UPDATE agents SET status = 'error', current_task = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      `Dispatch failed: ${error.code || 'worker_creation_error'}`,
      worker.agentId
    );
    await cleanup(worker.agentId);
  }));
}

function emitDispatchFailed(ctx, assignments, outcome) {
  const { workers, error } = outcome;
  emit(ctx.agentId, 'WORKER_DISPATCH_FAILED', 'DISPATCH_WORKERS', `Worker dispatch failed: ${error.message}`, {
      requestedWorkers: ctx.autonomyPlan.workers?.length || assignments.length,
      selectedWorkers: assignments.length,
      createdWorkers: workers.length,
      sourceActionId: ctx.workerDispatchActionId || null,
      errorCode: error.code || 'WORKER_DISPATCH_FAILED'
  }, 'error');
}

function emitDispatchReconciled(ctx, assignments, workers) {
  if (assignments.length) {
    emit(ctx.agentId, 'WORKER_DISPATCH_RECONCILED', 'DISPATCH_WORKERS', `Created all ${workers.length} selected worker(s).`, {
      requestedWorkers: ctx.autonomyPlan.workers?.length || assignments.length,
      selectedWorkers: assignments.length,
      createdWorkers: workers.length,
      sourceActionId: ctx.workerDispatchActionId || null,
      workerIds: workers.map((worker) => worker.agentId),
      cellThreads: require('../autonomousWorkerCellBridge').receipts(workers),
      status: 'created'
    }, 'info');
  }
}

async function activateCreatedWorkers(ctx, workers) {
  if (!workers.length) return;
  await activateATeamRun(ctx, workers);
  emitTeamComposition(ctx, workers);
  await launchTrinityWorlds(ctx, workers);
  emitWorkerCreations(ctx.agentId, workers);
  reportWorkerDispatch(ctx, workers);
  await require('./missionWorkersEpochRegistration').registerAutonomousRound(ctx, workers);
}

async function activateATeamRun(ctx, workers) {
  const draft = ctx.autonomyPlan.aTeam?.teamRun;
  if (!draft?.teamRunId) return null;
  const run = await teamRunStore.load(ctx.db, draft.teamRunId);
  if (!run || run.status !== 'READY') return run;
  const members = run.members.map((member) => linkWorker(member, workers));
  const active = await aTeamRuntime.transitionRun({
    db: ctx.db, teamRunId: run.teamRunId, revision: run.revision,
    patch: { status: 'RUNNING', phase: 'EXECUTION', members }
  });
  ctx.autonomyPlan.aTeam.teamRun = active;
  return active;
}

function linkWorker(member, workers) {
  const worker = workers.find((entry) => entry.label === member.label || entry.subSystem === member.subSystem
    || entry.role === member.role);
  if (!worker) return member;
  return { ...member, agentId: worker.agentId, workerId: worker.agentId, status: 'ACTIVE' };
}

function assertWorkerDispatchMatches(assignments, workers, plan = {}) {
  assertDispatchCount(assignments, workers);
  const assignmentMismatch = assignments.some((assignment, index) => assignmentIdentityMismatch(assignment, workers[index]));
  const duplicateIds = new Set(workers.map((worker) => worker.agentId)).size !== workers.length;
  if (plan.nativeMissionPlan && !assignmentMismatch && !duplicateIds) {
    const nativeMismatch = assignments.some((assignment, index) => nativeDispatchMismatch(assignment, workers[index]));
    if (nativeMismatch) throw Object.assign(new Error('Created workers differ from the sealed native objective plan.'),
      { code: 'NATIVE_OBJECTIVE_DISPATCH_MISMATCH' });
  }
  if (!assignmentMismatch && !duplicateIds) return;
  throw Object.assign(new Error('Created workers do not match the selected assignment identities.'),
    { code: 'WORKER_DISPATCH_ASSIGNMENT_MISMATCH', selectedWorkers: assignments.length, createdWorkers: workers.length });
}

function assertDispatchCount(assignments, workers) {
  if (workers.length === assignments.length) return;
  throw Object.assign(new Error(`Worker dispatch count mismatch: selected ${assignments.length}, created ${workers.length}.`), {
    code: 'WORKER_DISPATCH_COUNT_MISMATCH', selectedWorkers: assignments.length, createdWorkers: workers.length
  });
}

function assignmentIdentityMismatch(assignment, worker) {
  return !worker?.agentId || Boolean(assignment.label && assignment.label !== worker.label)
    || Boolean(assignment.role && assignment.role !== worker.role);
}

function nativeDispatchMismatch(assignment, worker) {
  return assignment.workerId !== worker.agentId || assignment.workerKind !== worker.workerKind
    || !require('node:util').isDeepStrictEqual(assignment.methodContract, worker.methodContract);
}

function emitDispatchDeferred(ctx, assignments) {
  if (!assignments.length) return;
  emit(ctx.agentId, 'WORKER_DISPATCH_DEFERRED', 'DISPATCH_WORKERS', 'Selected worker assignments were not dispatched because autonomous orchestration is disabled by mission policy.', {
    requestedWorkers: ctx.autonomyPlan.workers?.length || assignments.length,
    selectedWorkers: assignments.length,
    createdWorkers: 0,
    reason: 'autonomous_orchestration_disabled',
    policy: ctx.normalizedMission.executionPolicy || {}
  }, 'warning');
}
module.exports = { orchestrateAutonomousWorkers, assertWorkerDispatchMatches, activateATeamRun, linkWorker, capAssignments };
