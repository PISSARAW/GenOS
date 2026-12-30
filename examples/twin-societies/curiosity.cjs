'use strict';
const { computeCuriosity } = require('../../backend/src/services/curiosityService');
const { hash } = require('./world.cjs');

// Only use real, observed exposure counts; no predicted error or learning
// progress has been measured, so do not claim empirical intrinsic learning.
function priorVerified(snapshot, obs) {
  const journal = snapshot.ecologicalState?.runtime?.executions || {};
  return Object.values(journal).filter(r => r.status === 'verified' && r.individualId === obs.person.id &&
    r.output?.agent === obs.person.id && r.outputDigest === hash(r.output));
}
function candidateScore(choice, history) {
  const seenCount = history.filter(r => r.output.decision?.choice === choice.id).length;
  const domain = { seenCount, knownAffordanceCount: 1, testedAffordanceCount: Math.min(1, seenCount),
    totalAffordanceCount: 1, errorHistory: [], predictionVariance: 0 };
  return { choice: choice.id, seenCount, score: computeCuriosity(domain), learningProgressMeasured: false };
}
function prepare(snapshot, obs) {
  const history = priorVerified(snapshot, obs);
  const candidates = obs.choices.filter(c => ['explore', 'craft', 'study', 'teach', 'move'].includes(c.type));
  const scores = candidates.map(c => candidateScore(c, history)).sort((a,b) => b.score-a.score || a.choice.localeCompare(b.choice));
  return { scores: scores.slice(0, 3), evidence: `world:observation:${hash(obs)}`,
    status: 'native novelty/affordance scoring; learning progress not measured' };
}
module.exports = { prepare };
