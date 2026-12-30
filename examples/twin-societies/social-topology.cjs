'use strict';

const world = require('./world.cjs');
const quorum = require('../../backend/src/services/biocenose/judgment/communityQuorumService');

function registeredRoster(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.every(id => typeof id === 'string' && id.length > 0)
    && new Set(ids).size === ids.length;
}

function validSigners(proposal, roster) {
  const ids = proposal.signers;
  return Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length
    && ids.every(id => roster.includes(id));
}

function evaluateProposal(proposal, roster) {
  if (!validSigners(proposal, roster)) return { proposalId: proposal.id, status: 'invalid-signature-evidence' };
  const required = Math.min(3, roster.length);
  // The world uses fixed population size in its institution rule. This is a
  // register of voting seats, not a claim that every inhabitant is biologically alive.
  const members = roster.map(memberId => ({ memberId, status: 'ACTIVE', role: 'resident' }));
  // A real signature records support. Missing signatures record no position,
  // so do not invent abstention, dissent, reasoning, independent verification, etc.
  const judgments = proposal.signers.map(memberId => ({ memberId, judgment: { position: 'SUPPORT' } }));
  const result = quorum.evaluate({ members, judgments, constitution: {
    quorumPolicy: { minimumParticipationRatio: required / roster.length, supportThreshold: 1 }
  } });
  return { proposalId: proposal.id, status: 'evaluated', required, actualSignatures: [...proposal.signers],
    quorum: result, signatureEvidence: `sha256:${world.hash(proposal)}` };
}

function compact(result) {
  return { proposalId: result.proposalId, recordedSupporters: result.quorum.activeVotes,
    requiredSupporters: result.required, quorumReached: result.quorum.reached,
    additionalSupportNeeded: Math.max(0, result.required - result.quorum.activeVotes) };
}

function prepare(obs, rosterIds) {
  const proposals = obs.local?.proposals || [];
  if (!registeredRoster(rosterIds)) return absent('registered-roster-unavailable');
  if (!rosterIds.includes(obs.person.id)) return absent('observer-not-registered');
  if (!proposals.length) return absent('no-visible-proposal');
  const evaluated = proposals.map(proposal => evaluateProposal(proposal, rosterIds));
  const available = evaluated.filter(item => item.status === 'evaluated');
  const executed = available.length > 0;
  return { context: { socialTopology: { proposalQuorums: available.map(compact),
    note: 'Signature count reflects current public commitments only, not collective agreement or evidence of correctness.' } },
    receipt: { mechanism: 'biocenose.communityQuorumService', executed, fullTopologyExecuted: false,
      evidence: `sha256:${world.hash({ obs, rosterIds })}`, evaluated } };
}

function absent(reason) {
  return { context: {}, receipt: { mechanism: 'biocenose.communityQuorumService', executed: false,
    fullTopologyExecuted: false, reason } };
}

module.exports = { prepare };
