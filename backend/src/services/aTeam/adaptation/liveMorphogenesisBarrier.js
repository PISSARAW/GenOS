'use strict';

const store = require('../teamRunStore');
const { assertLease } = require('../execution/runnerLeaseService');
const DEFAULT_BARRIER_MS = 2000;
const ACTIVE = new Set(['running', 'queued', 'claimed', 'repairing', 'freezing', 'thawing', 'cancelling']);

function ready(input, pair) {
  const { scheduling, observed } = input;
  if (!scheduling?.pending?.has(pair.target.workerId)) return false;
  if (observed.statuses.get(pair.source.workerId) !== 'completed') return false;
  const nodes = observed.graph.nodes.filter(node => node.memberId === pair.target.memberId);
  return nodes.length > 0 && nodes.every(node => node.status === 'READY' && node.ownerAgentId === pair.target.workerId);
}

async function save(input, record) {
  const { db, run, runnerToken } = input;
  assertLease(run, runnerToken);
  await store.update({ db, teamRunId: run.teamRunId, revision: run.revision,
    patch: { execution: { ...run.execution, morphogenesisBarrier: record } } });
}

async function release(input, record, reason) {
  await save(input, { ...record, decision: 'RELEASED', reason, decidedAt: input.scheduling.now() });
  return null;
}

async function begin(input, candidate) {
  const { pair, quality } = candidate;
  const { scheduling, run } = input;
  const startedAt = scheduling.now();
  const windowMs = run.adaptiveMorphogenesis.barrierMs ?? DEFAULT_BARRIER_MS;
  const deadline = Math.min(startedAt + windowMs, scheduling.deadline);
  const record = { workerId: pair.target.workerId, memberId: pair.target.memberId,
    sourceWorkerId: pair.source.workerId, triggerReceiptId: quality.receiptId,
    startedAt, deadline, decision: 'DEFERRED', reason: 'parallel_worker_active' };
  if (!windowMs) return release(input, record, 'barrier_disabled');
  if (deadline <= startedAt) return release(input, record, 'mission_deadline');
  await save(input, record);
  scheduling.deferred = record;
  return null;
}

function samePair(record, pair) {
  return record.workerId === pair.target.workerId && record.memberId === pair.target.memberId
    && record.sourceWorkerId === pair.source.workerId;
}

async function reassess(input, findEligible, busy) {
  const { scheduling } = input;
  if (!scheduling) return null;
  const record = input.run.execution.morphogenesisBarrier;
  if (scheduling.now() >= scheduling.deadline) return release(input, record, 'mission_deadline');
  if (scheduling.now() >= record.deadline) return release(input, record, 'barrier_timeout');
  const candidate = await findEligible(input, pair => samePair(record, pair) && ready(input, pair));
  if (!candidate || candidate.quality.receiptId !== record.triggerReceiptId) {
    return release(input, record, 'eligibility_changed');
  }
  if (scheduling.now() >= record.deadline) return release(input, record, 'barrier_timeout');
  if (!busy) return candidate;
  scheduling.deferred = record;
  return null;
}

// Only the dependency scheduler can open one wait window. No standby is reserved while waiting.
async function decide(input, findEligible) {
  const record = input.run.execution.morphogenesisBarrier;
  const busy = [...input.observed.statuses.values()].some(status => ACTIVE.has(status));
  if (record?.decision === 'DEFERRED') return reassess(input, findEligible, busy);
  if (!busy) return findEligible(input, pair => pair.target.workerId !== record?.workerId
    && (!input.scheduling || input.scheduling.pending?.has(pair.target.workerId)));
  if (record || !input.scheduling?.pending) return null;
  const candidate = await findEligible(input, pair => ready(input, pair));
  return candidate ? begin(input, candidate) : null;
}

function selected(input) {
  const record = input.run.execution.morphogenesisBarrier;
  if (record?.decision !== 'DEFERRED') return {};
  return { morphogenesisBarrier: { ...record, decision: 'RESELECTED',
    reason: 'quiescence_observed', decidedAt: input.scheduling.now() } };
}

module.exports = { decide, selected };
