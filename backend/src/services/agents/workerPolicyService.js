'use strict';

const POLICIES = Object.freeze({
  scout_cell: { maxIterations: 1 },
  resident_daemon: { maxIterations: null, maxTimeMs: 1800000 },
  bounded_worker: { maxIterations: 10, maxTokens: 20000, maxQualityTokens: 160000, maxTimeMs: 540000 },
  adaptive_worker: { maxIterations: 20, maxStrategyChanges: 3, maxCognitiveChanges: 2, maxTokens: 20000, maxTimeMs: 540000 },
  specialist: { maxIterations: 20, maxStrategyChanges: 3, maxCognitiveChanges: 2, maxTokens: 32768, maxQualityTokens: 160000, maxTimeMs: 540000 },
  procedural_executor: { maxIterations: 10, maxTokens: 0, executionMode: 'deterministic' },
  symbiotic_worker: { maxIterations: 10 },
  verifier_worker: { maxIterations: 5, maxTokens: 40000, maxTimeMs: 540000 },
  red_worker: { maxIterations: 5, maxTokens: 20000, maxTimeMs: 540000, maxCpuMs: 1500000 },
  experimental_worker: { maxIterations: 10 },
  formal_worker: { maxIterations: 10, maxTokens: 0, executionMode: 'deterministic' },
  synthesis_worker: { maxIterations: 10, maxQualityTokens: 160000 },
  creative_worker: { maxIterations: 10, maxCognitiveChanges: 2, maxTokens: 40000, maxQualityTokens: 160000, maxTimeMs: 1800000 },
  medical_worker: { maxIterations: 8 },
  recovery_worker: { maxIterations: 3, maxTokens: 32768 },
  forensic_worker: { maxIterations: 5, maxTokens: 40000 },
  liaison_worker: { maxIterations: 10, maxMessages: 32, maxTokens: 40000 },
  teaching_worker: { maxIterations: 10 },
  sub_orchestrator: { maxIterations: 30, maxChildren: 5, maxTokens: 32768 }
});

function workerPolicy(kind) {
  return POLICIES[kind] || {};
}

module.exports = { POLICIES, workerPolicy };
