'use strict';
const { rankMemories } = require('../../backend/src/services/memory/situationalRecallService');
const { compileContext } = require('../../backend/src/services/memory/memoryContextCompiler');
const { hash } = require('./world.cjs');

// The ecological archive is quality/diversity selected and is not the ledger.
// Result entries can dominate execution entries. Read verified, digest-bound
// decisions directly from the durable native runtime journal instead.
function validReceipt(receipt, agentId) {
  return receipt.status === 'verified' && receipt.individualId === agentId &&
    receipt.output?.agent === agentId && typeof receipt.output?.decision?.choice === 'string' &&
    Array.isArray(receipt.evidenceRefs) && receipt.evidenceRefs.length > 0 &&
    receipt.outputDigest === hash(receipt.output);
}
function priorRound(id) {
  return Number(/^r(\d+)-a\d+$/.exec(id)?.[1] || 0);
}
function receiptMemory(receipt, obs) {
  const decision = receipt.output.decision;
  return {
    id: receipt.executionId, category: 'Experience', status: 'SUCCESS',
    summary: `${decision.choice}: ${decision.message || ''}`,
    similarityScore: Math.max(0, 1 - (obs.round - priorRound(receipt.executionId)) / 20),
    evidenceRefs: receipt.evidenceRefs,
    provenance: { hash: receipt.outputDigest },
    decision: { choice: decision.choice, message: decision.message || '' }
  };
}
function recall(snapshot, obs) {
  const journal = snapshot.ecologicalState?.runtime?.executions || {};
  const candidates = Object.values(journal).filter(r => validReceipt(r, obs.person.id))
    .filter(r => priorRound(r.executionId) < obs.round).map(r => receiptMemory(r, obs));
  const query = `Ressources, besoins et coopération: ${obs.person.aspiration} ${obs.person.location}`;
  const ranked = rankMemories(query, candidates, { recallPhase: 'exploration', referenceTime: 0 });
  const selected = compileContext({ relevantEpisodes: ranked.slice(0, 5), query, budget: 240 });
  return { entries: selected.items.map(item => ({
    id: item.id, ...item.decision, proof: item.evidenceRefs[0], digest: item.provenance.hash,
    rank: item.recall.rank, policy: item.recall.policy
  })), candidateCount: candidates.length, tokensEstimated: selected.usedTokens };
}
module.exports = { recall };
