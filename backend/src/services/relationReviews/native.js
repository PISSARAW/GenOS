'use strict';

const v = require('./validation');
const contracts = require('../epistemic/codePostconditionContract');
const receipts = require('../epistemicVerifierReceiptService');
const trust = require('../verifierTrustRegistry');
const STRATEGIES = ['code_remainder', 'code_quotient'];

function verifierDigest() { return trust.resolveVerifierDigest({ type: 'relational_review' }); }
function implementationCurrent() {
  if (v.digest(require('../verifierImplementationManifest').implementationManifest()) !== v.digest(trust.deploymentManifest)) v.fail('IMPLEMENTATION_CHANGED', 503);
}
function signingReady() {
  const keys = require('../epistemicReceiptKeyring');
  try { if (Buffer.byteLength(keys.keyFor(keys.currentKeyId())) >= 32) return; } catch {}
  v.fail('SIGNING_KEY_UNAVAILABLE', 503);
}
function subject(state, source, revision) {
  return { contract: contracts.descriptor(), contractHash: contracts.hash(),
    artifact: { expression: source.bytes.toString('utf8'), contentHash: source.hash },
    binding: { reviewId: state.id, scope: state.scope, revision, sourceBindingHash: source.bindingHash } };
}
async function evaluate(state, source, revision) {
  implementationCurrent();
  const target = subject(state, source, revision);
  const runs = await Promise.all(STRATEGIES.map(strategy => require('../epistemic/oracleNativeProcess').run(target,
    { kind: 'code', strategy, timeoutMs: 5000 })));
  runs.forEach((run, index) => validateRun(run, { target, strategy: STRATEGIES[index] }));
  implementationCurrent();
  const statuses = runs.map(run => run.result.status);
  const status = statuses.every(value => value === 'verified') ? 'supported' : combinedStatus(runs);
  return { verdict: status, counterexample: status === 'refuted' ? runs[0].result.counterexample : null,
    runs, domainHash: contracts.hash() };
}
function combinedStatus(runs) {
  const sameWitness = v.digest(runs[0].result.counterexample || null) === v.digest(runs[1].result.counterexample || null);
  return runs.every(run => run.result.status === 'refuted') && sameWitness && runs[0].result.counterexample ? 'refuted' : 'inconclusive';
}
function validateRun(run, input) {
  const detail = run.detail;
  if (detail.inputDigest !== `sha256:${v.sha256(JSON.stringify({ subject: input.target, strategy: input.strategy }))}`) v.fail('EXECUTION_BINDING');
  if (run.result.status === 'inconclusive') return;
  if (!Number.isSafeInteger(detail.processId) || detail.processId < 1 || detail.exitCode !== 0 || detail.timedOut) v.fail('EXECUTION_UNATTESTED');
  if (run.result.contractHash !== contracts.hash() || run.result.artifactContentHash !== input.target.artifact.contentHash) v.fail('EXECUTION_BINDING');
  validateCoverage(run.result);
}
function validateCoverage(result) {
  if (result.status === 'verified' && (result.coverage?.complete !== true || result.coverage.checkedCases !== 264)) v.fail('EXECUTION_COVERAGE');
}
function seal(payload) {
  signingReady();
  implementationCurrent();
  const receipt = receipts.issueReceipt({ resultId: `rel-review:${v.digest(payload.binding)}`,
    evidenceDigest: v.digest(payload), verifierDigest: verifierDigest(),
    status: { supported: 'verified', refuted: 'refuted', inconclusive: 'inconclusive' }[payload.verdict],
    independent: false, evidenceTypes: ['bounded_native_relational_review'],
    coveredObligations: [payload.domainHash], executionEvidence: [payload] });
  return { payload, receipt, hash: v.digest({ payload, receipt }) };
}
function validate(proof) {
  if (!proof || v.digest({ payload: proof.payload, receipt: proof.receipt }) !== proof.hash) v.fail('ATTESTATION_INTEGRITY');
  const p = proof.payload;
  const r = proof.receipt;
  const valid = receipts.validateReceipt(r, [verifierDigest()]) && r.evidenceDigest === v.digest(p)
    && r.resultId === `rel-review:${v.digest(p.binding)}` && r.independent === false
    && r.status === { supported: 'verified', refuted: 'refuted', inconclusive: 'inconclusive' }[p.verdict]
    && v.digest(r.executionEvidence) === v.digest([p]);
  if (!valid) v.fail('ATTESTATION_UNTRUSTED');
  return proof;
}
function binding(state, operationId) {
  return { reviewId: state.id, scope: state.scope, revision: state.revision,
    sourceHash: state.sourceHash, sourceBindingHash: state.sourceBindingHash,
    producer: state.producer, critic: state.critic, operationId };
}
function recipe(state, source, proof) {
  validate(proof);
  if (!proof.payload.counterexample) v.fail('COUNTEREXAMPLE_ABSENT');
  return { schema: 'genos.relational-review-reproduction/v1', binding: structuredClone(proof.payload.binding),
    source: require('./sources').publicSource(source), domain: contracts.descriptor(), domainHash: contracts.hash(),
    verifierDigest: verifierDigest(), proof };
}
async function reproduce(recipe) {
  v.object(recipe, ['schema', 'binding', 'source', 'domain', 'domainHash', 'verifierDigest', 'proof']);
  validate(recipe.proof);
  validateRecipeDomain(recipe);
  const p = recipe.proof.payload;
  const s = recipe.source;
  validateRecipeSource(recipe);
  const state = { id: p.binding.reviewId, scope: p.binding.scope };
  const observed = await evaluate(state, { bytes: Buffer.from(s.content, 'utf8'), hash: s.sha256,
    bindingHash: p.binding.sourceBindingHash }, p.binding.revision);
  const reproduced = observed.verdict === 'refuted' && v.digest(observed.counterexample) === v.digest(p.counterexample);
  if (!reproduced) v.fail('COUNTEREXAMPLE_NOT_REPRODUCED');
  return { verdict: 'refuted', reproduced: true, verdictHash: recipe.proof.hash,
    counterexample: observed.counterexample, runs: observed.runs, domainHash: observed.domainHash };
}
function validateRecipeDomain(recipe) {
  if (recipe.schema !== 'genos.relational-review-reproduction/v1' || recipe.verifierDigest !== verifierDigest()
    || recipe.domainHash !== contracts.hash() || v.digest(recipe.domain) !== v.digest(contracts.descriptor())) v.fail('REPRODUCTION_DOMAIN_MISMATCH');
}
function validateRecipeSource(recipe) {
  const { source: s, proof: { payload: p } } = recipe;
  if (v.digest(recipe.binding) !== v.digest(p.binding) || s.sha256 !== p.binding.sourceHash
    || v.sha256(Buffer.from(s.content, 'utf8')) !== s.sha256
    || v.digest({ hash: s.sha256, origin: s.origin }) !== p.binding.sourceBindingHash) v.fail('REPRODUCTION_SOURCE_MISMATCH');
}

module.exports = { verifierDigest, signingReady, evaluate, seal, validate, binding, recipe, reproduce };
