'use strict';

const assert = require('node:assert/strict');
const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
const findings = require('../src/services/daemon/findings/findingService');
const research = require('../src/services/daemon/research/daemonResearchService');

async function main() {
  const value = await fixture();
  try {
    const candidate = await findings.createFinding(value.db, { id: 'finding.external-live-probe',
      territoryId: value.context.territoryId, headSha: 'a'.repeat(40), detectorId: 'knowledge-gap',
      claim: 'Check whether the official Node documentation sources contain AbortController',
      scope: { type: 'cross-cutting', value: 'node-documentation' }, createdBy: value.context.daemonId,
      status: 'HYPOTHESIZED', limitations: ['Literal observation only; no general semantic claim'] });
    const [episode] = await research.proposeFromFindings(value.db, { findings: [candidate.finding] });
    await research.authorize(value.db, { id: episode.id, territoryId: value.context.territoryId,
      needle: 'AbortController', maxBytes: 4194304, ttlMs: 120000,
      sources: ['https://nodejs.org/api/globals.html', 'https://raw.githubusercontent.com/nodejs/node/main/doc/api/globals.md'] });
    const result = await research.execute(value.db, { id: episode.id });
    console.log(JSON.stringify(result));
    assert.equal(result.status, 'SOURCED');
    assert.notEqual(result.workerProcessId, result.verifierProcessId);
    assert.equal(result.requestsUsed, 4);
    assert.equal(result.mayPromote, false);
  } finally { await closeFixture(value); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
