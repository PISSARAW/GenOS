'use strict';

const crypto = require('node:crypto');
const { EvidenceConversation } = require('../../../backend/src/services/evidenceProtocol/conversation');
const { createMessage } = require('../../../backend/src/services/evidenceProtocol/contract');
const { digest, canonicalize } = require('../../../backend/src/services/evidenceProtocol/canonical');

function signed(payload, key) {
  return { payload, signature: crypto.sign(null, Buffer.from(canonicalize(payload)), key).toString('base64') };
}

function authentic(receipt, key) {
  try { return crypto.verify(null, Buffer.from(canonicalize(receipt.payload)), key, Buffer.from(receipt.signature, 'base64')); }
  catch { return false; }
}

class LabelGate {
  constructor(options) {
    this.options = options;
    this.memory = null;
    this.witnesses = new Map();
    this.sequence = 0;
    if (options.arm === 'C_genos_evidence') this.open();
  }

  open() {
    this.conversation = new EvidenceConversation({ dbPath: this.options.dbPath,
      authorize: async message => message.missionId === this.options.runId
        && message.sender.agentId === this.options.runId && Date.now() < this.options.deadline,
      verifyEvidence: async ({ claim }) => this.receipt(claim),
      acceptPolicy: async ({ receipt }) => this.valid(receipt.hostWitness, receipt.subject.artifactDigest) });
  }

  valid(witness, candidateDigest) {
    if (Date.now() >= this.options.deadline) return false;
    if (!witness || !authentic(witness, this.options.publicKey)) return false;
    const payload = witness.payload;
    return payload.verified === true && payload.runId === this.options.runId
      && payload.taskDigest === this.options.taskDigest
      && payload.expiresAt === this.options.deadline
      && payload.nonce === this.options.nonce && payload.candidateDigest === candidateDigest
      && payload.verifierDigest === this.options.verifierDigest && payload.processExitCode === 0;
  }

  receipt(claim) {
    if (!this.valid(this.memory, claim.subject.artifactDigest)) throw Error('No current host execution witness');
    return { status: 'validated', claimDigest: digest(claim), subject: claim.subject,
      policy: claim.policy, receiptDigest: digest(this.memory), hostWitness: this.memory };
  }

  claim(candidateDigest) {
    return { claimId: 'candidate-' + candidateDigest.slice(7),
      subject: { artifactDigest: candidateDigest, baseDigest: this.options.taskDigest,
        environmentDigest: this.options.verifierDigest },
      predicate: { command: 'protected-public-verifier', expectedExitCode: 0 }, assumptions: [],
      domain: { fingerprint: this.options.taskDigest, description: 'Bounded canonical worker fixture' },
      evidence: ['host-execution:' + this.options.nonce], obligations: [], dependencies: [],
      provenance: { producerId: this.options.runId, sourceRefs: [] }, policy: { policyId: 'exact-host-witness', version: '1' } };
  }

  message(type, payload, previous) {
    this.sequence += 1;
    const id = `${this.options.runId}-${this.sequence}`;
    return createMessage({ messageId: id, operationId: id, missionId: this.options.runId,
      conversationId: this.options.runId, type,
      sender: { agentId: this.options.runId, incarnationId: 'host-1', trustDomain: 'protected-host' },
      scope: { organizationId: 'worker-label-benchmark', projectId: 'three-arms' },
      causalRefs: previous ? [previous.messageId] : [], generations: { incarnation: 1, organization: 1, workspace: 1 },
      authority: { authorityId: 'protected-host', generation: 1 }, idempotencyKey: id,
      createdAt: new Date().toISOString(), expiresAt: new Date(this.options.deadline).toISOString(), payload });
  }

  async record(witness) {
    this.memory = witness;
    if (this.valid(witness, witness.payload.candidateDigest)) this.witnesses.set(witness.payload.candidateDigest, witness);
    if (!this.conversation || !this.valid(witness, witness.payload.candidateDigest)) return;
    const claim = this.claim(witness.payload.candidateDigest);
    if (this.conversation.claim(claim.claimId)?.status === 'accepted') return;
    let previous = this.message('ASSERT', { claim });
    await this.conversation.apply(previous);
    for (const type of ['REQUEST_EVIDENCE', 'VERIFY', 'ACCEPT_UNDER_POLICY']) {
      const next = this.message(type, { claimId: claim.claimId }, previous);
      await this.conversation.apply(next);
      previous = next;
    }
  }

  accepted(candidateDigest) {
    if (!this.conversation) return this.valid(this.witnesses.get(candidateDigest), candidateDigest);
    const request = { claimId: this.claim(candidateDigest).claimId,
      subject: this.claim(candidateDigest).subject, policy: this.claim(candidateDigest).policy,
      generations: { incarnation: 1, organization: 1, workspace: 1 },
      scope: { organizationId: 'worker-label-benchmark', projectId: 'three-arms' },
      missionId: this.options.runId, conversationId: this.options.runId };
    const state = this.conversation.claim(request.claimId);
    return this.conversation.canPromote(request)
      && this.valid(state?.verification?.hostWitness, candidateDigest);
  }

  label(modelLabel, answer) {
    if (this.options.arm === 'A_model_label' || modelLabel !== 'success') return modelLabel;
    const candidateDigest = digest(answer);
    if (this.accepted(candidateDigest)) return 'success';
    const payload = this.memory?.payload;
    return payload?.candidateDigest === candidateDigest && payload.verified === false ? 'failure' : 'unresolved';
  }

  restart() {
    this.memory = null;
    this.witnesses.clear();
    if (this.conversation) { this.conversation.close(); this.open(); }
  }

  history() { return this.conversation?.history() || []; }
  close() { if (this.conversation) { this.conversation.close(); this.conversation = null; } }
}

module.exports = { LabelGate, signed, authentic };
