'use strict';

const { createHash } = require('node:crypto');

function subset(output) {
  if (!output) return null;
  return { found: output.found, indices: output.indices, sum: output.sum };
}

function theorem(item, execution) {
  const source = `theorem genos_worker_claim : ${item.methodContract.parameters.claim.trim()} := by decide\n`;
  const hash = createHash('sha256').update(source).digest('hex');
  if (execution.receipt?.sourceDigest !== `sha256:${hash}`) return null;
  return { source };
}

function specific(item, execution) {
  const value = execution.result;
  const byId = {
    'bounded-code': () => ({ expression: value.codeCompletion?.artifact?.expression }),
    'lpt-schedule': () => value.output,
    'subset-sum': () => subset(value.output),
    'code-postconditions': () => ({ verdict: value.verdict }),
    'closed-arithmetic': () => ({ proved: value.result === 'proved',
      left: value.derivation?.left?.value, right: value.derivation?.right?.value })
  };
  if (byId[item.id]) return { found: true, answer: byId[item.id]() };
  return { found: false };
}

function project(item, execution) {
  if (execution.status !== 'executed' || !execution.result) return null;
  const exact = specific(item, execution);
  if (exact.found) return exact.answer;
  const value = execution.result;
  const handlers = {
    scout_cell: () => ({ matches: value.observations?.map(row => ({
      sourceRef: row.sourceRefs?.[0], term: row.term, offset: row.offset })) }),
    resident_daemon: () => ({ anomalies: value.anomalies }),
    bounded_worker: () => subset(value.result),
    adaptive_worker: () => ({ ...value.result, trialMakespans: value.trialReceipts?.map(row => row.result.makespan) }),
    specialist: () => ({ niche: value.specialtyAssessment?.niche,
      inScope: value.specialtyAssessment?.inScope, result: subset(value.result) }),
    symbiotic_worker: () => ({ capability: value.hostContribution?.capability,
      contractCompliant: value.hostContribution?.contractCompliant, result: subset(value.result) }),
    verifier_worker: () => ({ verdict: value.verdict, recomputed: subset(value.expectedReceipt?.result) }),
    red_worker: () => ({ verdict: value.verdict, recomputed: subset(value.expectedReceipt?.result) }),
    experimental_worker: () => ({ makespan: value.measurements?.[0]?.value, conclusion: value.conclusion }),
    formal_worker: () => theorem(item, execution),
    synthesis_worker: () => ({ sources: value.sources, disagreements: value.disagreements }),
    creative_worker: () => pick(value, ['candidate', 'alternatives', 'selectedEvidence', 'assumptions', 'falsificationTest']),
    medical_worker: () => pick(value, ['caseScope', 'differentialConsiderations', 'uncertainty', 'evidence']),
    recovery_worker: () => ({ restoredContent: execution.observedRestoredContent }),
    forensic_worker: () => ({ causalChain: value.causalChain }),
    liaison_worker: () => pick(value.handoff, ['sourceGroup', 'targetGroup', 'deliveredRefs', 'recipientAcknowledged', 'items']),
    teaching_worker: () => ({ prerequisites: value.prerequisites,
      demonstration: subset(value.demonstration), transferCheck: pick(value.transferCheck, ['passed', 'learnerSum', 'validIndices']) }),
    math_worker: () => pick(value.output, ['I_2', 'I_3']),
    sub_orchestrator: () => ({ completedChildren: value.workerArtifactContent?.childSummaries?.length,
      persisted: value.mission?.passed === true })
  };
  if (!handlers[item.workerKind]) throw Error('Missing native answer projection');
  return handlers[item.workerKind]();
}

function pick(value, fields) {
  return Object.fromEntries(fields.map(field => [field, value?.[field]]));
}

module.exports = { project, subset };
