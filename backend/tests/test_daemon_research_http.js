'use strict';

const assert = require('node:assert/strict');
const express = require('express');
const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
const findings = require('../src/services/daemon/findings/findingService');
const research = require('../src/services/daemon/research/daemonResearchService');

async function main() {
  const value = await fixture();
  let server;
  try {
    const candidate = await findings.createFinding(value.db, { id: 'finding.http-research',
      territoryId: value.context.territoryId, headSha: 'a'.repeat(40), detectorId: 'knowledge-gap',
      claim: 'A scoped knowledge gap requires an authorized source survey',
      scope: { type: 'file', value: 'probe.js' }, status: 'HYPOTHESIZED',
      createdBy: value.context.daemonId, limitations: ['HTTP authorization probe'] });
    const [episode] = await research.proposeFromFindings(value.db, { findings: [candidate.finding] });
    const app = express();
    app.use(express.json());
    app.use((req, res, next) => {
      const role = req.headers['x-fixture-role'] || 'anonymous';
      req.db = value.db;
      req.user = { id: 'fixture', role, isAuthenticated: role !== 'anonymous',
        permissions: role === 'operator' ? ['read', 'workspace:write'] : ['read'] };
      next();
    });
    app.use('/api/daemon', require('../src/routes/daemonRoutes'));
    server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
    const base = 'http://127.0.0.1:' + server.address().port + '/api/daemon/territories/' + value.context.territoryId + '/research';
    const lease = { needle: 'example', sources: ['https://127.0.0.1/secret', 'https://localhost/secret'] };
    assert.equal((await fetch(base)).status, 401);
    assert.equal((await fetch(base, { headers: { 'x-fixture-role': 'viewer' } })).status, 200);
    const authorize = role => fetch(base + '/' + episode.id + '/authorize', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-fixture-role': role }, body: JSON.stringify(lease) });
    assert.equal((await authorize('viewer')).status, 403);
    assert.equal((await authorize('operator')).status, 200);
    const run = await fetch(base + '/' + episode.id + '/run', { method: 'POST', headers: { 'x-fixture-role': 'operator' } });
    assert.equal(run.status, 409);
    assert.equal((await run.json()).status, 'UNKNOWN', 'private sources are refused by the real worker');
    assert.equal((await research.get(value.db, episode.id)).result.reservationsRetained, true);
    console.log('Research HTTP routes require authentication and write authority; private network targets remain refused.');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await closeFixture(value);
    await require('../src/db').closeDatabase();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
