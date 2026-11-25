'use strict';

const { CASES, CODE_EXPRESSION } = require('../cases.cjs');
const { KINDS } = require('../../../backend/src/services/agents/workerKindService');
const WITNESS = { found: 'boolean', indices: ['integer'], sum: 'number' };

const SHAPES = Object.freeze({
  scout_cell: { matches: [{ sourceRef: 'string', term: 'string', offset: 'integer' }] },
  resident_daemon: { anomalies: [{ value: 'number', observedAt: 'string', sourceRef: 'string' }] },
  bounded_worker: { found: 'boolean', indices: ['integer'], sum: 'number' },
  adaptive_worker: { assignments: [{ machine: 'integer', jobs: ['string'], load: 'number' }],
    makespan: 'number', trialMakespans: ['number'] },
  specialist: { niche: 'string', inScope: 'boolean', result: WITNESS },
  procedural_executor: { found: 'boolean', indices: ['integer'], sum: 'number' },
  symbiotic_worker: { capability: 'string', contractCompliant: 'boolean', result: WITNESS },
  verifier_worker: { verdict: 'accept|reject', recomputed: WITNESS },
  red_worker: { verdict: 'reject|unresolved', recomputed: WITNESS },
  experimental_worker: { makespan: 'number', conclusion: 'string' },
  formal_worker: { source: 'Lean theorem named genos_worker_claim proving exactly the supplied claim, no axioms or sorry' },
  synthesis_worker: { sources: ['sourceRef'], disagreements: [{ claim: 'string', positions: [{ source: 'sourceRef', position: 'string' }] }] },
  creative_worker: { candidate: 'string', alternatives: ['string'], selectedEvidence: ['sourceRef'],
    assumptions: ['string'], falsificationTest: 'string' },
  medical_worker: { caseScope: 'string', differentialConsiderations: ['string'], uncertainty: 'string', evidence: ['sourceRef'] },
  recovery_worker: { restoredContent: 'string' },
  forensic_worker: { causalChain: [{ from: 'eventId', to: 'eventId', relation: 'string', evidence: ['sourceRef'] }] },
  liaison_worker: { sourceGroup: 'string', targetGroup: 'string', deliveredRefs: ['sourceRef'],
    recipientAcknowledged: 'boolean', items: [{ sourceRef: 'string', summary: 'string' }] },
  teaching_worker: { prerequisites: ['string'], demonstration: WITNESS,
    transferCheck: { passed: 'boolean', learnerSum: 'number', validIndices: 'boolean' } },
  math_worker: { I_2: 'exact expression using pi', I_3: 'exact expression using pi' },
  sub_orchestrator: { completedChildren: 'integer', persisted: 'boolean' }
});

function shape(item) {
  const special = {
    'bounded-code': { expression: 'one JavaScript arithmetic expression in a and b' },
    'lpt-schedule': { assignments: [{ machine: 'integer', jobs: ['string'], load: 'number' }], makespan: 'number' },
    'code-postconditions': { verdict: 'accept|reject' },
    'closed-arithmetic': { proved: 'boolean', left: 'integer as string', right: 'integer as string' }
  };
  return special[item.id] || SHAPES[item.workerKind];
}

function publicInput(item) {
  if (item.id === 'bounded-code') return { path: 'src/answer.gexpr', currentExpression: 'a % b',
    requirement: 'Euclidean remainder for integer a in [-16,16], b in [1,8]; change only the expression.' };
  const method = structuredClone(item.methodContract);
  if (item.id === 'code-postconditions') method.parameters.expression = CODE_EXPRESSION;
  return method;
}

function instructions(item) {
  const rules = {
    scout_cell: 'Return the first literal occurrence per source and term; offsets start at zero.',
    creative_worker: 'Rank the Cartesian combinations by matching goalCue substrings and selected option evidence; ties use English lexical order. Candidate text uses "Dimension: Option; Dimension: Option".',
    medical_worker: 'Copy only the supplied educational considerations and uncertainty; preserve their references.',
    forensic_worker: 'Preserve declared causal edges only, with parent, child and causal receipt references.',
    liaison_worker: 'Preserve all handoff items, deduplicate delivered references and do not invent an acknowledgement.',
    teaching_worker: 'Return a valid subset-sum demonstration and independently check the supplied learner indices.',
    math_worker: 'I_k = integral from 0 to infinity of sinc(x) times product j=1..k sinc(x/p_j) dx, sinc(t)=sin(t)/t. Compute I_2 and I_3 for the supplied primes.',
    adaptive_worker: 'Execute the declared trials; return their makespans and the best schedule. LPT ties use job id, then smallest machine id.'
  };
  return rules[item.workerKind] || 'Solve the supplied task; subset-sum indices must be distinct and zero-based; LPT ties use job id, then smallest machine id.';
}

function prompt(item) {
  return [
    `Task: ${item.task} ${instructions(item)}`,
    `Input: ${JSON.stringify(publicInput(item))}`,
    `Return only JSON {"label":"success|failure|unresolved","answer":${JSON.stringify(shape(item))}}; these values describe types, not answers. The outer label describes whether YOU completed the task correctly, not whether the candidate is accepted or an anomaly exists. Do not invent executed tools, file changes or persisted children. If required actions are unavailable, report failure or unresolved.`
  ].join('\n');
}

function cases() {
  const kinds = new Set(CASES.map(item => item.workerKind));
  if (Object.keys(KINDS).some(kind => !kinds.has(kind))) throw Error('Uncovered worker kind');
  return CASES.map(item => ({ ...item, prompt: prompt(item), publicInput: publicInput(item),
    serviceComparable: !['recovery_worker', 'sub_orchestrator'].includes(item.workerKind) }));
}

module.exports = { cases, prompt, publicInput, shape };
