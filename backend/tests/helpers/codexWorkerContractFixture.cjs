'use strict';

const kinds = require('../../src/services/agents/workerKindService');
const guard = require('../../bin/codex-worker-contract.cjs');
const refs = ['mission'];

function state(kind, overrides = {}) {
  const contract = kinds.buildWorkerContract(kind, { orchestratorAgentId: 'parent',
    specialtyNiche: 'audit', hostContractId: 'host', hostCapabilities: ['deterministic_procedure'],
    ...overrides });
  const value = { isWorker: true, mission: { agentId: 'worker', orchestratorAgentId: 'parent',
    workerKind: kind, workerContractJson: JSON.stringify(contract) } };
  guard.initialize(value);
  return value;
}

function report(kind) {
  const dossier = {
    resident_daemon: { territoryReport: { territoryId: 'audit', observedAt: '2026-12-12T00:00:00Z', sourceRefs: refs } },
    bounded_worker: { scopeCompletion: { scopeRef: 'audit', completedRefs: refs } },
    adaptive_worker: { strategyTrace: [{ strategy: 'controlled_probe', decision: 'retained', reason: 'Audit', evidence: refs }] },
    specialist: { specialtyAssessment: { niche: 'audit', inScope: true, evidence: refs } },
    symbiotic_worker: { hostContribution: { hostContractId: 'host', capability: 'deterministic_procedure', contractCompliant: true, evidence: refs } },
    recovery_worker: { recoveryReceipt: { action: 'restore_checkpoint', restoredState: 'ok', receiptId: 'invented', evidence: refs } },
    liaison_worker: { handoff: { sourceGroup: 'a', targetGroup: 'b', deliveredRefs: refs,
      delivery: 'parent_dossier', recipientAcknowledged: false } },
    sub_orchestrator: { childSummaries: [] }
  };
  const verification = { testedClaim: 'Claim', verificationMethod: 'Review', verdict: 'unresolved',
    reproductionSteps: ['Read mission'], evidence: refs };
  const content = {
    scout_cell: { observations: [{ observation: 'Observed input', sourceRefs: refs, confidence: 0.5, uncertainties: [] }] },
    verifier_worker: verification,
    red_worker: { ...verification, counterexamples: [] },
    experimental_worker: { hypothesis: 'H', protocol: ['Review input'], measurements: [{ metric: 'Count', value: 1, unit: 'item', evidence: refs }] },
    synthesis_worker: { synthesis: 'Input summary', sources: refs, disagreements: [] },
    creative_worker: { candidate: 'Candidate', assumptions: ['A'], falsificationTest: 'T' },
    medical_worker: { caseScope: 'synthetic_educational', differentialConsiderations: ['General considerations'], uncertainty: 'High', safetyNote: 'Educational only.' },
    forensic_worker: { causalChain: [{ from: 'a', to: 'b', relation: 'Declared', evidence: refs }], evidence: refs },
    teaching_worker: { prerequisites: ['Input'], steps: ['Read'], evidence: refs }
  };
  const result = { outcome: 'success', claims: [{ statement: 'Input inspected', evidence: refs }], uncertainties: [], ...dossier[kind] };
  if (content[kind]) result.workerArtifact = { type: kinds.kindDefinition(kind).artifact,
    content: content[kind], provenance: { sourceRefs: refs } };
  return result;
}

module.exports = { state, report };
