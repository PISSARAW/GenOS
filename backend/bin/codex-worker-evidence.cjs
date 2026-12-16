'use strict';

const REFERENCE_FIELDS = new Set(['evidence', 'sourceRefs', 'evidenceRefs', 'completedRefs', 'deliveredRefs', 'sources']);

function failure(message) {
  throw Object.assign(new Error(message), { code: 'CODEX_WORKER_EVIDENCE_UNVERIFIED' });
}

function references(value) {
  const result = [];
  const pending = [value];
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== 'object') continue;
    for (const [key, item] of Object.entries(node)) {
      if (REFERENCE_FIELDS.has(key) && Array.isArray(item)) result.push(...item.filter(ref => typeof ref === 'string'));
      if (item && typeof item === 'object') pending.push(item);
    }
  }
  return result;
}

function observe(witness, item) {
  const output = item.result;
  if (!output || output.isError === true) return;
  retain(witness, output.structuredContent || {});
  for (const block of output.content || []) {
    if (block.type !== 'text') continue;
    try { retain(witness, JSON.parse(block.text)); }
    catch (_) { /* A text response does not attest a structured reference. */ }
  }
}

function retain(witness, value) {
  if (!value || value.success === false || value.error || value.isError === true) return;
  for (const ref of references(value)) witness.references.add(ref);
}

function validate(input) {
  const { witness, report, artifact } = input;
  const unknown = references(report).filter(ref => !witness.references.has(ref));
  if (unknown.length) failure(`Unwitnessed worker references: ${[...new Set(unknown)].join(', ')}.`);
  const kind = witness.contract.identity.workerKind;
  if (kind === 'recovery_worker') failure('Codex cannot attest restoration from a declared receipt; use the native recovery executor.');
  if (kind === 'liaison_worker') validateHandoff(artifact.content.handoff);
  const cognitive = artifact.content.cognitiveTrace || report.cognitiveTrace || [];
  if (!Array.isArray(cognitive)) failure('Invalid cognitive trace.');
  const changes = cognitive.filter(entry => entry?.decision === 'changed').length;
  if (changes > (witness.contract.limits.maxCognitiveChanges || 0)) failure('Reported cognitive-change limit exceeded.');
}

function validateHandoff(handoff) {
  if (handoff.delivery !== 'parent_dossier' || handoff.recipientAcknowledged !== false) {
    failure('Handoff requires parent_dossier delivery and no claim of recipient acknowledgement.');
  }
}

module.exports = { references, observe, validate };
