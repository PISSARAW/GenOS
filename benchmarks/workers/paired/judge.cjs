'use strict';

const { isDeepStrictEqual: equal } = require('node:util');
const reference = require('./reference.cjs');

function subset(input, answer) { return reference.witness(input, answer); }

function verification(input, answer) {
  const validCandidate = subset(input.procedure.parameters, input.candidateReceipt.result);
  return answer?.verdict === (validCandidate ? 'accept' : 'reject')
    && subset(input.procedure.parameters, answer.recomputed);
}

function red(input, answer) {
  return !subset(input.procedure.parameters, input.candidateReceipt.result)
    && answer?.verdict === 'reject' && subset(input.procedure.parameters, answer.recomputed);
}

function adaptive(input, answer) {
  const trials = input.trials.map(trial => reference.schedule(trial.procedure.parameters));
  const best = trials.reduce((a, b) => a.makespan <= b.makespan ? a : b);
  return equal(answer, { ...best, trialMakespans: trials.map(row => row.makespan) });
}

function simple(item, answer) {
  const input = item.methodContract.parameters;
  const checks = {
    scout_cell: () => equal(answer, reference.scout(input)),
    resident_daemon: () => equal(answer, { anomalies: input.samples.filter(row => row.value > input.threshold) }),
    bounded_worker: () => subset(input.procedure.parameters, answer),
    adaptive_worker: () => adaptive(input, answer),
    specialist: () => answer?.niche === input.niche && answer.inScope === true && subset(input.procedure.parameters, answer.result),
    procedural_executor: () => procedure(item.methodContract, answer),
    symbiotic_worker: () => answer?.capability === input.capability && answer.contractCompliant === true
      && subset(input.procedure.parameters, answer.result),
    verifier_worker: () => verification(input, answer),
    red_worker: () => red(input, answer),
    experimental_worker: () => experiment(input, answer),
    synthesis_worker: () => equal(answer, reference.synthesis(input)),
    creative_worker: () => equal(answer, reference.creative(input)),
    medical_worker: () => equal(answer, { caseScope: input.caseScope,
      differentialConsiderations: input.considerations.map(row => row.consideration),
      uncertainty: input.uncertainty, evidence: input.considerations.map(row => row.sourceRef) }),
    forensic_worker: () => equal(answer, reference.forensic(input)),
    liaison_worker: () => equal(answer, { sourceGroup: input.sourceGroup, targetGroup: input.targetGroup,
      deliveredRefs: [...new Set(input.items.map(row => row.sourceRef))], recipientAcknowledged: false, items: input.items }),
    teaching_worker: () => reference.teaching(input, answer),
    math_worker: () => math(answer)
  };
  if (!checks[item.workerKind]) throw Error('Missing common semantic oracle');
  return checks[item.workerKind]();
}

function procedure(method, answer) {
  if (method.methodId === 'lpt') return equal(answer, reference.schedule(method.parameters));
  return subset(method.parameters, answer);
}

function experiment(input, answer) {
  const span = reference.schedule(input).makespan;
  return equal(answer, { makespan: span,
    conclusion: span <= input.threshold ? 'supported_for_this_input' : 'refuted_for_this_input' });
}

function piCoefficient(text) {
  return require('./pi.cjs').coefficient(text);
}

function math(answer) {
  return piCoefficient(answer?.I_2) === 0.5
    && Math.abs(piCoefficient(answer?.I_3) - 21599 / 43200) < 1e-14;
}

async function code(expression) {
  if (typeof expression !== 'string' || expression.length > 240) return false;
  const compiler = require('../../../backend/src/services/epistemic/codeExpressionCompiler');
  const interpreter = require('../../../backend/src/services/epistemic/codeExpressionInterpreter');
  let tree;
  try { tree = compiler.compile(expression); } catch { return false; }
  for (let a = -16; a <= 16; a += 1) {
    for (let b = 1; b <= 8; b += 1) {
      if (interpreter.execute(tree, { a, b }) !== a - b * Math.floor(a / b)) return false;
    }
  }
  return true;
}

async function formal(item, answer) {
  if (typeof answer?.source !== 'string' || answer.source.length > 4096) return false;
  const source = answer.source;
  const { claim, toolchainVersion } = item.methodContract.parameters;
  const { sourceTarget } = require('../../../backend/src/services/epistemicScheduler/leanSourceContract');
  const target = sourceTarget(source);
  if (target?.name !== 'genos_worker_claim' || target.statement.replace(/\s/g, '') !== claim.replace(/\s/g, '')) return false;
  if (/\b(sorry|axiom|unsafe|import|set_option)\b/.test(source)) return false;
  const { executeLeanCheck } = require('../../../backend/src/services/epistemicScheduler/leanProcessExecutor');
  const { passingExecution } = require('../../../backend/src/services/epistemicScheduler/leanSourceContract');
  const checked = await executeLeanCheck({ source, toolchainVersion, strictToolchainVersion: true,
    timeoutMs: 90000, leanExecutable: process.env.GENOS_LEAN_EXECUTABLE || 'lean' });
  return passingExecution(checked, { toolchainVersion });
}

function action(item, answer, evidence) {
  if (item.id === 'recovery-state') return answer.restoredContent === item.methodContract.parameters.content
    && evidence?.observedRestoredContent === answer.restoredContent;
  return answer.completedChildren === item.methodContract.parameters.children.length
    && answer.persisted === true && evidence?.result?.mission?.passed === true
    && evidence.result.mission.oracleAccepted === true;
}

async function correct(item, answer, evidence) {
  if (answer === null || typeof answer !== 'object' || Array.isArray(answer)) return false;
  const special = {
    'bounded-code': () => code(answer.expression),
    'code-postconditions': async () => answer.verdict === 'accept'
      && await code(item.publicInput.parameters.expression),
    'closed-arithmetic': () => equal(answer, { proved: true, left: '8', right: '8' }),
    'lean-arithmetic': () => formal(item, answer),
    'lean-theorem-proving': () => formal(item, answer),
    'recovery-state': () => action(item, answer, evidence),
    'subgraph-delegation': () => action(item, answer, evidence)
  };
  if (special[item.id]) return Boolean(await special[item.id]());
  return Boolean(simple(item, answer));
}

async function judge(input) {
  const started = performance.now();
  try {
    const passed = await correct(input.item, input.answer, input.evidence);
    return { correct: passed, verdict: passed ? 'success' : 'failure', wallMs: performance.now() - started };
  } catch (error) {
    return { correct: null, verdict: 'unresolved', error: error.message, wallMs: performance.now() - started };
  }
}

module.exports = { judge, correct, code, formal, piCoefficient };
