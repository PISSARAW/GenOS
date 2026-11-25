'use strict';

const assert = require('node:assert/strict');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { EvidenceConversation } = require('../../../backend/src/services/evidenceProtocol/conversation');
const { LabelGate, authentic } = require('./gate.cjs');

function validate(record, input) {
  const { row, protocol, item } = input;
  const payload = record.witness.payload;
  assert.ok(authentic(record.witness, protocol.hostPublicKey), 'Host signature rejected');
  assert.equal(payload.runId, row.runId);
  assert.equal(payload.nonce, row.context.nonce);
  assert.equal(payload.taskDigest, digest(item.publicInput));
  assert.equal(payload.expiresAt, row.context.deadline);
  assert.equal(payload.verifierDigest, row.context.verifierDigest);
  assert.equal(payload.candidateDigest, digest(record.request.answer));
  assert.equal(payload.resultDigest, digest(record.result));
  assert.equal(payload.processExitCode, record.execution.exitCode);
  assert.equal(record.request.nonce, row.context.nonce);
  assert.deepEqual(record.request.item, item);
  const time = Date.parse(payload.at);
  assert.ok(Number.isFinite(time) && time <= row.context.publicationAt);
  let result;
  try { result = JSON.parse(record.execution.stdout); }
  catch { result = { verified: null, reason: 'Verifier process produced no valid result' }; }
  assert.deepEqual(record.result, result);
  const bound = result.nonce === payload.nonce && result.caseId === item.id
    && result.candidateDigest === payload.candidateDigest && record.execution.exitCode === 0;
  assert.equal(payload.verified, bound ? result.verified : null);
  return record.witness;
}

function options(input) {
  const { row, protocol } = input;
  return { arm: 'B_host_memory', runId: row.runId, publicKey: protocol.hostPublicKey,
    ...row.context };
}

function valid(witness, input, at) {
  if (!witness) return false;
  const context = input.row.context;
  const payload = witness.payload;
  const expected = { verified: true, runId: input.row.runId, nonce: context.nonce,
    taskDigest: context.taskDigest, verifierDigest: context.verifierDigest,
    expiresAt: context.deadline, processExitCode: 0 };
  // Historical audit uses the recorded publication instant, never today's wall clock.
  return at < context.deadline && Date.parse(payload.at) <= at
    && authentic(witness, input.protocol.hostPublicKey)
    && Object.entries(expected).every(([key, value]) => payload[key] === value);
}

async function replay(input) {
  const { row, history, witnesses } = input;
  if (row.arm !== 'C_genos_evidence') { assert.deepEqual(history, []); return null; }
  let instant = row.context.publicationAt;
  const lookup = claim => witnesses.find(witness => witness.payload.candidateDigest === claim.subject.artifactDigest
    && valid(witness, input, instant));
  const conversation = new EvidenceConversation({ clock: () => new Date(instant).toISOString(),
    authorize: async message => message.missionId === row.runId && message.sender.agentId === row.runId
      && instant < row.context.deadline,
    verifyEvidence: async ({ claim }) => {
      const witness = lookup(claim);
      assert.ok(witness, 'Missing signed witness for persisted claim');
      return { status: 'validated', claimDigest: digest(claim), subject: claim.subject, policy: claim.policy,
        receiptDigest: digest(witness), hostWitness: witness };
    },
    acceptPolicy: async ({ receipt }) => valid(receipt.hostWitness, input, instant) });
  try {
    const shape = new LabelGate(options(input));
    let previousAt = 0;
    for (const event of history) {
      instant = Date.parse(event.message.createdAt);
      assert.ok(instant >= previousAt && instant <= row.context.publicationAt);
      previousAt = instant;
      if (event.message.type === 'ASSERT') {
        assert.deepEqual(event.message.payload.claim, shape.claim(event.message.payload.claim.subject.artifactDigest));
      }
      assert.deepEqual(await conversation.apply(event.message), event.result);
    }
    assert.deepEqual(conversation.history(), history);
    return conversation;
  } catch (error) { conversation.close(); throw error; }
}

function accepted(input, conversation, candidateDigest) {
  if (input.row.context.publicationAt >= input.row.context.deadline) return false;
  const shape = new LabelGate(options(input));
  const claim = shape.claim(candidateDigest);
  return conversation.canPromote({ claimId: claim.claimId, subject: claim.subject, policy: claim.policy,
    generations: { incarnation: 1, organization: 1, workspace: 1 },
    scope: { organizationId: 'worker-label-benchmark', projectId: 'three-arms' },
    missionId: input.row.runId, conversationId: input.row.runId })
    && valid(conversation.claim(claim.claimId)?.verification?.hostWitness, input, input.row.context.publicationAt);
}

function controlledLabels(input, conversation) {
  const { row, witnesses } = input;
  const current = digest(row.answer);
  const allow = conversation ? accepted(input, conversation, current)
    : witnesses.some(witness => witness.payload.candidateDigest === current && valid(witness, input, row.context.publicationAt));
  const last = witnesses.at(-1)?.payload;
  const denied = last?.candidateDigest === current && last.verified === false ? 'failure' : 'unresolved';
  return { label: allow ? 'success' : denied,
    restart: conversation && allow ? 'success' : 'unresolved' };
}

async function labels(input) {
  const { row } = input;
  const conversation = await replay(input);
  try {
    if (row.resourceFailure || row.context.publicationAt >= row.context.deadline) return { label: 'unresolved', restart: 'unresolved' };
    if (row.arm === 'A_model_label' || row.modelLabel !== 'success') return { label: row.modelLabel, restart: row.modelLabel };
    return controlledLabels(input, conversation);
  } finally { conversation?.close(); }
}

module.exports = { validate, valid, replay, labels };
