'use strict';

function allowed(source, claim) {
  if (typeof source !== 'string' || source.length > 1000) return false;
  const match = /^\s*theorem\s+genos_worker_claim\s*:\s*([0-9+*%=<>≤≥\s]+?)\s*:=\s*by\s+(decide|rfl)\s*$/u.exec(source);
  return Boolean(match && match[1].replace(/\s/g, '') === claim.replace(/\s/g, ''));
}

module.exports = { allowed };
