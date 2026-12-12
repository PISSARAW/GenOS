'use strict';

const fixture = require('./missionProtocolsMorphFixture');
const snapshots = require('../../src/services/morphogenesis/morphogenesisTransitionSnapshotService');
const authority = require('../../src/services/morphogenesis/morphogenesisProductionAuthority');
const hysteresis = require('../../src/services/morphogenesis/morphogenesisHysteresisStore');

async function create() {
  const ctx = await fixture.create();
  try {
    const snapshot = await snapshots.capture({ ...ctx, transitionId: 'audit-authority' });
    const hysteresisState = await hysteresis.load(ctx.db, { ...ctx.req.tenant, missionId: ctx.missionId });
    const input = { ...ctx, snapshot, hysteresisState, currentTopology: 'trinity' };
    return { ...ctx, input, body: authority.request(input) };
  } catch (error) { await ctx.close(); throw error; }
}

async function adjudicate(body, trust = process.env.GENOS_CLI_AUTHORITY_TRUST_JSON) {
  return require('../../src/services/genosCli').runGenos(['morphogenesis-adjudicate', '--stdin'], {
    timeoutMs: 10000, input: JSON.stringify(body),
    envOverrides: { GENOS_CLI_AUTHORITY_TRUST_JSON: trust }
  });
}

module.exports = { create, adjudicate };
