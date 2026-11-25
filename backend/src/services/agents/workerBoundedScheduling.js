'use strict';

const { runProcedure, assertProcedureInput } = require('./deterministicWorkerProcedures');
const { error } = require('./workerNativeEvidence');

function assertBounds(parameters) {
  assertProcedureInput({ version: 1, methodId: 'lpt', parameters });
  const total = parameters.jobs.reduce((sum, job) => sum + job.duration, 0);
  if (parameters.jobs.length > 8 || parameters.machines > 4 || !Number.isSafeInteger(total)) {
    throw error('WORKER_ADAPTATION_INVALID', 'Bounded scheduling search requires at most eight jobs, four machines and a safe integer total.');
  }
}

function explore(index, state) {
  if (Date.now() > state.deadline) throw error('WORKER_DEADLINE_EXCEEDED', 'Scheduling search deadline exceeded.');
  if (index === state.jobs.length) {
    const makespan = Math.max(...state.bins.map(bin => bin.load));
    if (makespan < state.best.makespan) state.best = { assignments: structuredClone(state.bins), makespan };
    return;
  }
  for (const bin of state.bins) place(index, bin, state);
}

function place(index, bin, state) {
  const job = state.jobs[index];
  if (bin.load + job.duration >= state.best.makespan) return;
  bin.load += job.duration;
  bin.jobs.push(job.id);
  explore(index + 1, state);
  bin.jobs.pop();
  bin.load -= job.duration;
}

function run(procedure, context) {
  const parameters = procedure.parameters;
  assertBounds(parameters);
  const baseline = runProcedure(procedure);
  const jobs = [...parameters.jobs].sort((a, b) => b.duration - a.duration
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const state = { jobs, best: baseline.output, deadline: context.deadline ?? Infinity,
    bins: Array.from({ length: parameters.machines }, (_, machine) => ({ machine, jobs: [], load: 0 })) };
  explore(0, state);
  return { methodId: 'bounded_search', parameters, output: state.best };
}

module.exports = { assertBounds, run };
