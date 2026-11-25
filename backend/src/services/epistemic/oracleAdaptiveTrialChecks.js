'use strict';

const { createHash } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const { encode } = require('../trinityProvenanceValues');
const digest = value => createHash('sha256').update(encode(value)).digest('hex');

function validTrial(trial, algorithms) {
  const method = trial?.procedure;
  if (method?.version !== 1 || method.methodId !== 'lpt' || !algorithms.validLptInput(method.parameters)) return false;
  const input = method.parameters;
  if (trial.strategy === 'controlled_probe') return true;
  return trial.strategy === 'bounded_search' && input.jobs.length <= 8 && input.machines <= 4;
}

function validInput(input, algorithms) {
  const trials = input?.trials;
  if (!Array.isArray(trials) || !trials.length || trials.length > 20) return false;
  const target = input.targetMakespan;
  if (target !== undefined && (!Number.isSafeInteger(target) || target < 1)) return false;
  return trials.every(trial => validTrial(trial, algorithms)
    && isDeepStrictEqual(trial.procedure.parameters, trials[0].procedure.parameters));
}

function exhaustiveCost(parameters) {
  const state = { durations: parameters.jobs.map(job => job.duration),
    loads: Array(parameters.machines).fill(0), best: Infinity };
  enumerate(0, state);
  return state.best;
}

function enumerate(index, state) {
  if (index === state.durations.length) {
    state.best = Math.min(state.best, Math.max(...state.loads));
    return;
  }
  for (let machine = 0; machine < state.loads.length; machine += 1) {
    state.loads[machine] += state.durations[index];
    enumerate(index + 1, state);
    state.loads[machine] -= state.durations[index];
  }
}

function partitionCost(parameters) {
  const size = 2 ** parameters.jobs.length;
  const sums = Array(size).fill(0);
  for (let mask = 1; mask < size; mask += 1) {
    const bit = mask & -mask;
    sums[mask] = sums[mask ^ bit] + parameters.jobs[Math.log2(bit)].duration;
  }
  let previous = [...sums];
  for (let machine = 1; machine < parameters.machines; machine += 1) {
    previous = sums.map((_, mask) => bestPartition(mask, { sums, previous }));
  }
  return previous[size - 1];
}

function bestPartition(mask, state) {
  let best = Infinity;
  let subset = mask;
  for (;;) {
    best = Math.min(best, Math.max(state.sums[subset], state.previous[mask ^ subset]));
    if (!subset) return best;
    subset = (subset - 1) & mask;
  }
}

function validBin(bin, state) {
  if (!Array.isArray(bin?.jobs)) return false;
  let load = 0;
  for (const id of bin.jobs) {
    if (!state.jobs.has(id) || state.seen.has(id)) return false;
    state.seen.add(id);
    load += state.jobs.get(id);
  }
  return load === bin.load;
}

function validSchedule(output, input) {
  if (!Array.isArray(output?.assignments) || output.assignments.length !== input.machines) return false;
  const state = { jobs: new Map(input.jobs.map(job => [job.id, job.duration])), seen: new Set() };
  const valid = output.assignments.every((bin, machine) => bin.machine === machine && validBin(bin, state));
  return valid && state.seen.size === input.jobs.length
    && output.makespan === Math.max(...output.assignments.map(bin => bin.load));
}

function validReceipt(trial, receipt) {
  const methodId = trial.strategy === 'controlled_probe' ? 'lpt' : 'bounded_search';
  const parameters = trial.procedure.parameters;
  const inputDigest = `sha256:${digest({ methodId, parameters })}`;
  if (receipt?.schema !== 'genos.adaptive-trial/v1' || receipt.methodId !== methodId
    || receipt.inputDigest !== inputDigest) return false;
  const payload = { methodId, inputDigest, output: receipt.result };
  return receipt.id === `solver://sha256:${digest(payload)}`;
}

function expectedOutput(trial, strategy, algorithms) {
  const input = trial.procedure.parameters;
  if (trial.strategy === 'controlled_probe') {
    return strategy === 'adaptive_trial_map' ? algorithms.lptMap(input) : algorithms.lptReplay(input);
  }
  const makespan = strategy === 'adaptive_trial_map' ? exhaustiveCost(input) : partitionCost(input);
  return { makespan };
}

function validOutput(trial, receipt, expected) {
  if (!validReceipt(trial, receipt)) return false;
  if (trial.strategy === 'controlled_probe') return isDeepStrictEqual(receipt.result, expected);
  return validSchedule(receipt.result, trial.procedure.parameters) && receipt.result.makespan === expected.makespan;
}

function traceEntry(trial, index, receipts) {
  const previous = receipts[index - 1];
  const current = receipts[index];
  if (previous && previous.methodId !== current.methodId) return { strategy: trial.strategy, decision: 'changed',
    reason: `Previous makespan ${previous.result.makespan}; changed strategy to ${trial.strategy}; observed makespan ${current.result.makespan}.`,
    evidence: [current.id] };
  const label = trial.strategy === 'controlled_probe' ? 'Controlled probe' : 'Bounded search';
  return { strategy: trial.strategy, decision: 'retained',
    reason: `${label} ${index + 1}; the declared strategy is unchanged and observed makespan is ${current.result.makespan}.`,
    evidence: [current.id] };
}

function verifyTrials(subject, strategy, algorithms) {
  const { trials, targetMakespan } = subject.method.parameters;
  const receipts = subject.result?.trialReceipts;
  if (!Array.isArray(receipts) || !receipts.length || receipts.length > trials.length) return false;
  let executed = 0;
  for (const trial of trials) {
    const expected = expectedOutput(trial, strategy, algorithms);
    if (!validOutput(trial, receipts[executed], expected)) return false;
    executed += 1;
    if (targetMakespan !== undefined && expected.makespan <= targetMakespan) break;
  }
  if (receipts.length !== executed) return false;
  return validSummary(subject.result, trials, targetMakespan);
}

function validSummary(result, trials, targetMakespan) {
  const receipts = result.trialReceipts;
  const trace = trials.slice(0, receipts.length).map((trial, index) => traceEntry(trial, index, receipts));
  const best = receipts.map(receipt => receipt.result).reduce((a, b) => b.makespan < a.makespan ? b : a);
  return isDeepStrictEqual(result.strategyTrace, trace) && isDeepStrictEqual(result.result, best)
    && (targetMakespan === undefined || best.makespan <= targetMakespan);
}

function check(subject, strategy, algorithms) {
  const valid = ['adaptive_trial_map', 'adaptive_trial_replay'].includes(strategy)
    && subject?.method?.version === 1 && subject.method.methodId === 'adapt_procedure'
    && validInput(subject.method?.parameters, algorithms) && verifyTrials(subject, strategy, algorithms);
  return { schema: 'genos.native-observation-postconditions/v1',
    status: valid ? 'verified' : 'refuted', reason: 'adaptive_trials_recomputed', strategy };
}

function searchOrderMatches(parameters, output) {
  if (parameters.jobs.length > 8 || parameters.machines > 4) return false;
  const reversed = { ...parameters, jobs: [...parameters.jobs].reverse() };
  return validSchedule(output, reversed) && partitionCost(reversed) === output.makespan;
}

module.exports = { check, searchOrderMatches };
