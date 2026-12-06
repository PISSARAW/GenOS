'use strict';

const v = require('./validation');
const sources = require('./sources');
const store = require('./store');
const native = require('./native');
const relations = require('./relations');
const domain = require('../epistemic/codePostconditionContract');

function role(input, state) {
  const principal = v.principalId(input.principal);
  if (principal === state.producer.principalId) { v.binding(input.principal, state.producer.agentId); return 'producer'; }
  if (principal === state.critic.principalId) { v.binding(input.principal, state.critic.agentId); return 'critic'; }
  v.fail('PARTY_FORBIDDEN', 403);
}
function authorize(input, state) {
  const party = role(input, state);
  const producer = ['respond', 'revise', 'close', 'cancel'];
  const critic = ['acknowledge', 'attest', 'challenge', 'compare'];
  if (producer.includes(input.action) && party !== 'producer') v.fail('ROLE_FORBIDDEN', 403);
  if (critic.includes(input.action) && party !== 'critic') v.fail('ROLE_FORBIDDEN', 403);
  const types = { attest: ['verifier', 'reviewer'], challenge: ['adversary'], compare: ['rival'] };
  if (types[input.action] && !types[input.action].includes(state.critic.type)) v.fail('ROLE_FORBIDDEN', 403);
  return party === 'producer' ? state.producer.agentId : state.critic.agentId;
}
function deadline(state, action) {
  if (action === 'expire') { if (Date.now() < state.request.validUntil) v.fail('NOT_EXPIRED'); return; }
  if (action !== 'close' && Date.now() >= state.request.validUntil) v.fail('EXPIRED');
}
function allowed(state, action) {
  if (['closed', 'cancelled', 'expired'].includes(state.status)) v.fail('STATE_CONFLICT');
  const states = { acknowledge: ['requested'], attest: ['received'], challenge: ['received'], compare: ['received'],
    respond: ['reviewed', 'followup'], revise: ['reviewed', 'followup'], close: ['followup'] };
  if (states[action] && !states[action].includes(state.status)) v.fail('STATE_CONFLICT');
  deadline(state, action);
}
function boundSource(state, command) {
  if (command.sourceRevision !== state.revision || command.sourceHash !== state.sourceHash) v.fail('SOURCE_REVISION_CONFLICT');
}
async function proof(db, input) {
  const { state, revision } = input;
  const p = await store.verdict(db, { scope: state.scope, id: state.id, revision });
  const s = await sources.load(db, { scope: state.scope, id: state.id, revision });
  const b = p.payload.binding;
  if (b.sourceHash !== s.hash || b.sourceBindingHash !== s.bindingHash || p.payload.domainHash !== state.request.domainHash
    || v.digest(b.producer) !== v.digest(state.producer) || v.digest(b.critic) !== v.digest(state.critic)) v.fail('VERDICT_BINDING');
  if (input.hash && p.hash !== input.hash) v.fail('VERDICT_HASH_CONFLICT');
  return p;
}
function charge(state, count) {
  if (state.nativeRuns + count > state.request.maxNativeRuns) v.fail('NATIVE_RUN_LIMIT');
  state.nativeRuns += count;
}
async function judge(db, input) {
  const { state, command, action, operation } = input;
  boundSource(state, command);
  native.signingReady();
  const source = await sources.load(db, { scope: state.scope, id: state.id, revision: state.revision });
  const alternative = action === 'compare' ? await sources.resolve(input, command.alternative) : null;
  if (alternative?.hash === source.hash) v.fail('ALTERNATIVE_IDENTICAL');
  charge(state, action === 'compare' ? 4 : 2);
  const observed = await native.evaluate(state, source, state.revision);
  let comparison = null;
  if (action === 'compare') {
    await sources.save(db, { state, slot: 'alternative', source: alternative });
    comparison = { source: sources.publicSource(alternative), observation: await native.evaluate(state, alternative, state.revision) };
  }
  const verdict = action === 'challenge' && observed.verdict !== 'refuted' ? 'inconclusive' : observed.verdict;
  const attestation = native.seal({ kind: 'relational_attested_review', binding: native.binding(state, operation.operationId),
    statement: domain.STATEMENT, domain: domain.descriptor(), domainHash: domain.hash(),
    verdict, rationale: command.rationale, counterexample: observed.counterexample,
    observations: observed.runs, comparison, promotionAllowed: false });
  await store.saveVerdict(db, { state, proof: attestation });
  state.verdictHash = attestation.hash;
  state.status = 'reviewed';
  return { verdictHash: attestation.hash, verdict, acknowledged: true, promotionAllowed: false };
}
async function reproduce(db, input) {
  const { state, command, operation } = input;
  const target = await proof(db, { state, revision: command.sourceRevision, hash: command.verdictHash });
  if (target.payload.binding.sourceHash !== command.sourceHash) v.fail('SOURCE_REVISION_CONFLICT');
  const source = await sources.load(db, { scope: state.scope, id: state.id, revision: command.sourceRevision });
  charge(state, 2);
  native.signingReady();
  const observed = await native.reproduce(native.recipe(state, source, target));
  const old = { ...state, revision: command.sourceRevision, sourceHash: source.hash, sourceBindingHash: source.bindingHash };
  const reproduction = native.seal({ kind: 'relational_counterexample_reproduction', binding: native.binding(old, operation.operationId),
    verdict: 'refuted', counterexample: observed.counterexample, domainHash: domain.hash(),
    observations: observed.runs, originalVerdictHash: target.hash, promotionAllowed: false });
  if (!state.reproduced.includes(target.hash)) state.reproduced.push(target.hash);
  return { reproduced: true, reproduction };
}
async function respond(db, input) {
  const { state, command } = input;
  await proof(db, { state, revision: state.revision, hash: command.verdictHash });
  if (!['acknowledge', 'will_correct', 'dispute'].includes(command.decision)) v.fail('FOLLOWUP_DECISION_INVALID', 400);
  if (state.status === 'followup' && !resolvedDispute(state, command)) v.fail('FOLLOWUP_ALREADY_RECORDED');
  state.followup = { decision: command.decision, rationale: command.rationale, verdictHash: state.verdictHash };
  state.status = 'followup';
  return { followup: state.followup };
}
function resolvedDispute(state, command) {
  return state.followup.decision !== 'acknowledge' && command.decision === 'acknowledge'
    && state.reproduced.includes(state.verdictHash);
}
async function revise(db, input) {
  const { state, command } = input;
  if (state.revision >= state.request.maxRevisions) v.fail('REVISION_LIMIT');
  const source = await sources.resolve(input, command.source);
  if (source.hash === state.sourceHash) v.fail('SOURCE_UNCHANGED');
  state.revision += 1;
  await sources.save(db, { state, source, slot: 'target' });
  state.sourceHash = source.hash;
  state.sourceBindingHash = source.bindingHash;
  state.ackRevision = 0;
  state.verdictHash = null;
  state.followup = null;
  state.status = 'requested';
  return { rationale: command.rationale, sourceHash: source.hash };
}
async function close(db, input) {
  const { state, command } = input;
  const p = await proof(db, { state, revision: state.revision, hash: command.verdictHash });
  if (state.followup?.decision !== 'acknowledge') v.fail('FOLLOWUP_UNRESOLVED');
  if (p.payload.counterexample && !state.reproduced.includes(p.hash)) v.fail('REPRODUCTION_REQUIRED');
  state.status = 'closed';
  state.resolution = `${p.payload.verdict}_acknowledged`;
  return { resolution: state.resolution, promotionAllowed: false };
}
async function apply(db, input) {
  const { state, action, command } = input;
  if (!['close', 'cancel', 'expire'].includes(action)) await relations.requireActive(db, state);
  const handlers = { attest: judge, challenge: judge, compare: judge, reproduce, respond, revise, close };
  let result;
  if (handlers[action]) result = await handlers[action](db, input);
  else if (action === 'acknowledge') {
    boundSource(state, command);
    await relations.change(db, { state, event: 'admit' });
    state.ackRevision = state.revision;
    state.status = 'received';
    result = { acknowledgedRevision: state.revision, verdict: null };
  } else { state.status = action === 'cancel' ? 'cancelled' : 'expired'; result = { rationale: command.rationale || null }; }
  if (['closed', 'cancelled', 'expired'].includes(state.status)) await relations.change(db, { state, event: 'revoke' });
  return result;
}

module.exports = { role, authorize, deadline, allowed, proof, apply };
