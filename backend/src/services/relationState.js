'use strict';

const STATES = new Set(['proposed', 'active', 'suspended', 'revoked', 'expired']);

function natural(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validLifecycle(metadata) {
  if (!STATES.has(metadata.state ?? 'active')) return false;
  if (!validNumbers(metadata)) return false;
  if (metadata.validUntil == null) return true;
  return natural(metadata.validUntil) && metadata.validUntil >= (metadata.validFrom ?? 0);
}

function validNumbers(metadata) {
  return ['validFrom', 'version', 'updatedAtMs'].every((field) =>
    metadata[field] === undefined || natural(metadata[field]));
}

function isOperational(relation, at = Date.now()) {
  const metadata = relation.metadata;
  if (!metadata || Array.isArray(metadata) || typeof metadata !== 'object') return false;
  return validLifecycle(metadata) && (metadata.state ?? 'active') === 'active'
    && metadata.spatialPresent !== false
    && inWindow(metadata, at);
}

function inWindow(metadata, at) {
  return (metadata.validFrom ?? 0) <= at
    && (metadata.validUntil == null || at < metadata.validUntil);
}

function projectedState(metadata) {
  const state = metadata.state ?? 'active';
  return state === 'active' && metadata.spatialPresent === false ? 'suspended' : state;
}

module.exports = { validLifecycle, isOperational, projectedState };
