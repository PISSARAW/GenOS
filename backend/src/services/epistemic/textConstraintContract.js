'use strict';

const STATEMENT = 'The delivered text satisfies the sealed, explicitly bounded textual constraints; artistic quality is not certified.';

function normalized(value) {
  return String(value).normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

function validTerm(term) {
  return typeof term === 'string' && term.trim().length > 0 && term.length <= 128;
}

function validGroup(group) {
  return Array.isArray(group) && group.length > 0 && group.length <= 12 && group.every(validTerm);
}

function validTerms(groups) {
  return Array.isArray(groups) && groups.length > 0 && groups.length <= 32 && groups.every(validGroup);
}

function valid(contract) {
  if (contract?.domain !== 'text_constraints' || contract.version !== 1) return false;
  const { minWords, maxWords, requiredTerms } = contract;
  return Number.isSafeInteger(minWords) && minWords >= 1 && Number.isSafeInteger(maxWords)
    && maxWords >= minWords && maxWords <= 10000 && validTerms(requiredTerms);
}

function verify(content) {
  const contract = content.methodContract?.evaluator;
  if (!valid(contract)) return false;
  const artifact = content.report?.workerArtifact;
  if (artifact?.type !== 'creative_candidate') return false;
  const text = artifact.content?.candidate;
  if (typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > 200000) return false;
  const words = text.trim().split(/\s+/u).length;
  const source = normalized(text);
  return words >= contract.minWords && words <= contract.maxWords
    && contract.requiredTerms.every(group => group.some(term => source.includes(normalized(term))));
}

function statement(subject, fallback) {
  return subject.domain === 'text_constraints' ? STATEMENT : fallback;
}

module.exports = { valid, verify, statement, STATEMENT };
