'use strict';

const crypto = require('node:crypto');

function trusted(authority) {
  let registry;
  try { registry = JSON.parse(process.env.GENOS_CLI_AUTHORITY_TRUST_JSON || ''); }
  catch (_) { return false; }
  const key = registry?.[authority.keyId];
  if (!/^[a-f0-9]{64}$/i.test(key || '')) return false;
  const keyId = crypto.createHash('sha256').update(Buffer.from(key, 'hex')).digest('hex').slice(0, 32);
  return keyId === authority.keyId;
}

function assertFresh(authority) {
  if (authority.decision !== 'APPLY' || !Number.isSafeInteger(authority.expiresAtUnixMs)
    || authority.expiresAtUnixMs <= Date.now()) throw new Error('MISSION_MORPH_NATIVE_AUTHORITY_EXPIRED');
  if (!trusted(authority)) throw new Error('MISSION_MORPH_NATIVE_AUTHORITY_REVOKED');
}

module.exports = { assertFresh };
