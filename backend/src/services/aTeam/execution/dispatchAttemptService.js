'use strict';

const runtime = require('../aTeamRuntime');
const runs = require('../teamRunStore');
const graphs = require('../workGraph/workGraphStore');
const { closeMission } = require('../../missionClosureService');
const TERMINAL = new Set(['COMPLETED', 'FAILED', 'BLOCKED', 'CANCELLED']);

function failureClosure(run) {
  return closeMission({ missionId: require('../missionIdentity').runtimeMissionId(run),
    topology: 'a_team', lifecycleState: 'failed', barrierStatus: 'failed',
    requiredMemberIds: run.members.map(member => member.workerId), members: [],
    topologyValidation: { status: 'failed', reasons: ['initial_worker_launch_failed'] } });
}

async function failGraph(db, run, error) {
  const graph = await graphs.load(db, run.workGraphId);
  if (!graph) throw Object.assign(new Error('A-Team failure closure requires its WorkGraph.'),
    { code: 'ATEAM_WORK_GRAPH_MISSING' });
  const failed = new Set((error.failures || []).map(item => item.workerId));
  const nodes = graph.nodes.map(node => ['SUCCEEDED', 'FAILED', 'TIMED_OUT'].includes(node.status)
    ? node : { ...node, status: failed.has(node.ownerAgentId) ? 'FAILED' : 'BLOCKED',
      blockedReason: 'initial_worker_launch_failed' });
  await graphs.update({ db, workGraphId: graph.workGraphId, revision: graph.revision,
    graph: { ...graph, nodes, status: 'FAILED' } });
}

async function failRun(input, error) {
  return require('../../../db').withTransaction(input.db, async () => {
    const saved = await runs.load(input.db, input.teamRunId);
    if (!saved || TERMINAL.has(saved.status)) return;
    const run = await require('./runnerLeaseService').requireLease({ db: input.db,
      teamRunId: input.teamRunId, runnerToken: input.token });
    await failGraph(input.db, run, error);
    await runtime.transitionRun({ db: input.db, teamRunId: run.teamRunId, revision: run.revision,
      patch: { status: 'FAILED', phase: 'DEBRIEF', execution: { ...run.execution,
        integration: { accepted: false, completion: failureClosure(run),
          dispatchFailure: { code: error.code || 'A_TEAM_DISPATCH_FAILED',
            reason: error.message, failures: error.failures || [] } } } } });
  });
}

async function cleanup(input, failure) {
  for (const operation of [failRun, runtime.releaseExecution]) {
    try { await operation(input, failure); }
    catch (error) {
      (failure.cleanupFailures ||= []).push({ code: error.code || 'ATEAM_CLEANUP_FAILED', message: error.message });
      require('../../agentOrchestrationState').emit(input.orchestratorId, 'A_TEAM_CLOSURE_FAILED',
        'CLOSE_FAILED_DISPATCH', error.message, { teamRunId: input.teamRunId, code: error.code }, 'error');
    }
  }
}

async function run(input, action) {
  try { return await action(); }
  catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    await cleanup(input, failure);
    throw failure;
  }
}

module.exports = { run };
