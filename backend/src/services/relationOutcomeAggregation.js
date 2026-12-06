'use strict';

const { outcomeOf } = require('./relationOutcomeReceipt');
const { Components } = require('./relationalPhysiology/graph');

function originGroups(outcomes) {
  const nodes = outcomes.flatMap((item) => [`event:${item.eventId}`, `root:${item.sourceRoot}`]);
  const graph = new Components(nodes);
  for (const item of outcomes) graph.join(`event:${item.eventId}`, `root:${item.sourceRoot}`);
  return graph;
}

function conflictKeys(outcomes, graph) {
  const scores = new Map();
  const conflicts = new Set();
  for (const outcome of outcomes) {
    const key = graph.root(`event:${outcome.eventId}`);
    if (scores.has(key) && scores.get(key) !== outcome.success) conflicts.add(key);
    scores.set(key, outcome.success);
  }
  return conflicts;
}

function classify(outcome, state) {
  const key = state.graph.root(`event:${outcome.eventId}`);
  if (state.conflicts.has(key)) return 'CONFLICTING_ORIGIN';
  if (state.seen.has(key)) return 'DUPLICATE_ORIGIN';
  state.seen.add(key);
  return null;
}

function aggregate(rows, context) {
  const rejectedOutcomes = [];
  const verified = [];
  for (const row of rows) {
    try { verified.push(outcomeOf(row, context)); }
    catch (error) { rejectedOutcomes.push({ id: row.id, reason: error.code || 'RELATION_OUTCOME_UNVERIFIED' }); }
  }
  const graph = originGroups(verified);
  const state = { graph, seen: new Set(), conflicts: conflictKeys(verified, graph) };
  const outcomes = [];
  for (const outcome of verified) {
    const reason = classify(outcome, state);
    if (reason) rejectedOutcomes.push({ id: outcome.id, reason });
    else outcomes.push(outcome);
  }
  const successes = outcomes.filter((outcome) => outcome.success).length;
  return { outcomes, rejectedOutcomes, successes, failures: outcomes.length - successes,
    trust: outcomes.length ? Number(((1 + successes) / (2 + outcomes.length)).toFixed(6)) : null };
}

module.exports = { aggregate };
