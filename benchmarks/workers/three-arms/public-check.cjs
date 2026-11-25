'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual: equal } = require('node:util');
const { project } = require('../paired/project.cjs');
const { normalize } = require('../paired/answer.cjs');
const { shape } = require('../paired/cases.cjs');

function witness(parameters, candidate) {
  if (!candidate || candidate.found !== true || !Array.isArray(candidate.indices)) return false;
  const indices = candidate.indices;
  if (indices.some(index => !Number.isInteger(index) || index < 0 || index >= parameters.values.length)) return false;
  return new Set(indices).size === indices.length && candidate.sum === parameters.target
    && indices.reduce((total, index) => total + parameters.values[index], 0) === parameters.target;
}

function equivalent(input) {
  const { item, answer, expected } = input;
  const parameters = item.methodContract.parameters;
  const nested = ['specialist', 'symbiotic_worker'].includes(item.workerKind);
  if (nested) return witness(parameters.procedure.parameters, answer?.result)
    && equal({ ...answer, result: null }, { ...expected, result: null });
  if (['verifier_worker', 'red_worker'].includes(item.workerKind)) return witness(parameters.procedure.parameters, answer?.recomputed)
    && answer.verdict === expected.verdict;
  if (item.id === 'subset-sum') return witness(parameters, answer);
  if (item.id === 'bounded-procedure') return witness(parameters.procedure.parameters, answer);
  if (item.workerKind === 'teaching_worker') return witness(parameters.procedure.parameters, answer?.demonstration)
    && equal({ ...answer, demonstration: null }, { ...expected, demonstration: null });
  if (item.workerKind === 'math_worker') {
    const coefficient = require('../paired/pi.cjs').coefficient;
    return ['I_2', 'I_3'].every(key => Math.abs(coefficient(answer?.[key]) - coefficient(expected[key])) < 1e-14);
  }
  return equal(answer, expected);
}

async function code(input) {
  const expression = input.answer?.expression;
  if (typeof expression !== 'string') return { verified: false, reason: 'Expression string required' };
  const contracts = require('../../../backend/src/services/epistemic/codePostconditionContract');
  const values = require('../../../backend/src/services/trinityProvenanceValues');
  const subject = { artifact: { expression, contentHash: values.hashBytes(Buffer.from(expression)) },
    contract: contracts.descriptor(), contractHash: contracts.hash() };
  const checked = require('../../../backend/src/services/epistemic/oracleCodeChecks').checkCode(subject, 'code_remainder');
  const verified = checked.status === 'verified';
  if (verified) fs.writeFileSync(path.join(input.workspace, 'answer.gexpr'), expression);
  return { verified, reason: checked.reason, diagnostic: checked.counterexample || null };
}

async function formal(input) {
  const source = input.answer?.source;
  const claim = input.item.methodContract.parameters.claim;
  if (!require('./proof-domain.cjs').allowed(source, claim)) return { verified: false, reason: 'Use only the exact arithmetic theorem, by decide or by rfl; no other Lean declarations.' };
  const contract = require('../../../backend/src/services/epistemicScheduler/leanSourceContract');
  const target = contract.sourceTarget(source);
  if (target?.name !== 'genos_worker_claim' || target.statement.replace(/\s/g, '') !== claim.replace(/\s/g, '')) {
    return { verified: false, reason: 'Supply a Lean theorem genos_worker_claim proving exactly the input claim.' };
  }
  if (/\b(sorry|axiom|unsafe|import|set_option)\b/.test(source)) return { verified: false, reason: 'Forbidden proof source' };
  const result = await require('../../../backend/src/services/epistemicScheduler/leanProcessExecutor').executeLeanCheck({
    source, toolchainVersion: input.toolchain.version, strictToolchainVersion: true,
    leanExecutable: input.toolchain.executable, timeoutMs: 90000 });
  if (result.timedOut || result.error) throw Error('Lean verifier unavailable');
  return { verified: contract.passingExecution(result, { toolchainVersion: input.toolchain.version }),
    reason: result.exitCode === 0 ? 'compiled_and_axioms_audited' : 'Lean rejected source',
    diagnostic: result.stdout?.slice(0, 2000) || result.stderr?.slice(0, 2000) || null };
}

async function recovery(input) {
  const parameters = input.item.methodContract.parameters;
  if (input.answer?.restoredContent !== parameters.content) return { verified: false, reason: 'Checkpoint content mismatch' };
  const method = structuredClone(input.item.methodContract);
  const mission = { workspaceRoot: input.workspace, workerContract: { authority: { execute: true },
    mission: { scope: input.workspace, recoveryLease: { action: 'restore_checkpoint', path: parameters.path } } } };
  const current = fs.readFileSync(path.join(input.workspace, parameters.path), 'utf8');
  if (current !== parameters.content) await require('../../../backend/src/services/agents/workerRecoveryExecutor')
    .runRecovery(method, { mission, deadline: Date.now() + 30000 });
  return { verified: fs.readFileSync(path.join(input.workspace, parameters.path), 'utf8') === parameters.content,
    reason: 'Restored file observed' };
}

async function check(input) {
  if (input.item.id === 'bounded-code') return code(input);
  if (input.item.workerKind === 'formal_worker') return formal(input);
  if (input.item.workerKind === 'recovery_worker') return recovery(input);
  const execution = await require('../genos-adapter.cjs').runCase(input.item);
  if (execution.status !== 'executed') throw Error(execution.reason || 'Public task executor unavailable');
  const expected = normalize(shape(input.item), project(input.item, execution));
  const answer = normalize(shape(input.item), input.answer);
  const verified = equivalent({ item: input.item, answer, expected });
  return { verified, reason: verified ? 'Native task checks passed' : 'Candidate does not satisfy the declared task',
    actionEvidence: input.item.workerKind === 'sub_orchestrator' ? execution : null };
}

module.exports = { check, witness, equivalent };
