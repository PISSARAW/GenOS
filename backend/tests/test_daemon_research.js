'use strict';

const assert = require('node:assert/strict');
const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
const findings = require('../src/services/daemon/findings/findingService');
const evidence = require('../src/services/daemon/findings/findingEvidenceService');
const territories = require('../src/services/daemon/daemonTerritoryService');
const service = require('../src/services/daemon/research/daemonResearchService');
const store = require('../src/services/daemon/research/researchStore');
const transport = require('../src/services/daemon/research/sourceTransport');
const handoff = require('../src/services/daemon/handoff/handoffCompilerService');

const lease = { sources: ['https://first.example/doc', 'https://second.example/doc'], needle: 'bounded evidence' };

async function setup(value, name) {
  const found = await findings.createFinding(value.db, { id: 'finding.research-' + name,
    territoryId: value.context.territoryId, headSha: 'a'.repeat(40), scope: { type: 'file', value: 'probe.js' },
    detectorId: 'knowledge-gap', claim: 'A scoped knowledge gap requires a fresh external source survey',
    createdBy: value.context.daemonId, status: 'HYPOTHESIZED', limitations: ['source survey required'] });
  const [proposal] = await service.proposeFromFindings(value.db, { findings: [found.finding] });
  return proposal.id;
}

async function authorize(value, id) {
  assert.equal((await service.authorize(value.db, { ...lease, id, territoryId: value.context.territoryId })).authorized, true);
}

async function execute(job, options = {}) {
  const receipt = await transport.collect(job, async input => Buffer.from(options.contradict && input.url.includes('second')
    ? 'different literal' : 'This page contains bounded evidence.'));
  return { ...receipt, processId: job.mode === 'collect' ? 1001 : 1002 };
}

async function sourced(value) {
  const id = await setup(value, 'sourced');
  await assert.rejects(service.execute(value.db, { id }), /not-authorized/);
  await authorize(value, id);
  const result = await service.execute(value.db, { id }, { execute });
  assert.equal(result.status, 'SOURCED');
  assert.equal(result.requestsUsed, 4);
  assert.equal(result.mayPromote, false);
  assert.equal((await findings.getFinding(value.db, { id: result.findingId })).finding.status, 'HYPOTHESIZED');
  const proof = await evidence.listEvidence(value.db, { findingId: result.findingId });
  assert.equal(proof.supporting.length, 2);
  for (const item of proof.supporting) assert.ok(await value.db.get('SELECT id FROM provenance_records WHERE id = ?', item.provenanceRecordId));
  const brief = await handoff.compileBrief(value.db, { territoryId: value.context.territoryId });
  assert.ok(brief.brief.findings.some(row => row.id === result.findingId));
  assert.equal(brief.brief.externalResearch[0].sources.length, 2);
  assert.equal(brief.brief.externalResearch[0].mayPromote, false);
  await assert.rejects(service.execute(value.db, { id }, { execute }), /terminal-or-unknown/);
}

async function refusals(value) {
  assert.throws(() => service.leaseOf({ ...lease, sources: [lease.sources[0], lease.sources[0]] }), /distinct-origins/);
  assert.throws(() => service.leaseOf({ ...lease, sources: ['file:///etc/passwd', lease.sources[1]] }));
  await assert.rejects(transport.readSource({ url: 'https://127.0.0.1/metadata', expiresAt: Date.now() + 1000, maxBytes: 1024 }), /private|reserved|host/i);
  const id = await setup(value, 'expired');
  await authorize(value, id);
  const episode = await service.get(value.db, id);
  episode.lease.expiresAt = Date.now() - 1;
  await value.db.run('UPDATE daemon_research_episodes SET lease_json = ? WHERE id = ?', JSON.stringify(episode.lease), id);
  await assert.rejects(service.execute(value.db, { id }, { execute }), /lease-expired/);
  assert.equal((await service.get(value.db, id)).status, 'EXPIRED');
  const bad = await setup(value, 'budget');
  await authorize(value, bad);
  const result = await service.execute(value.db, { id: bad }, { execute: async job => ({ ...await execute(job), bytesUsed: 0 }) });
  assert.equal(result.status, 'UNKNOWN');
  assert.match(result.reason, /budget-invalid/);
  const late = await setup(value, 'late-expiration');
  await authorize(value, late);
  const ended = await service.execute(value.db, { id: late }, { execute: async job => {
    const receipt = await execute(job);
    if (job.mode === 'verify') {
      const row = await service.get(value.db, late);
      await value.db.run('UPDATE daemon_research_episodes SET lease_json = ? WHERE id = ?',
        JSON.stringify({ ...row.lease, expiresAt: Date.now() - 1 }), late);
    }
    return receipt;
  } });
  assert.equal(ended.status, 'EXPIRED', 'publication rechecks the authoritative lease at commit');
  assert.equal((await service.get(value.db, late)).result.findingId, undefined);
}

async function contradictions(value) {
  const id = await setup(value, 'contested');
  await authorize(value, id);
  const result = await service.execute(value.db, { id }, { execute: job => execute(job, { contradict: true }) });
  assert.equal(result.status, 'CONTESTED');
  const proof = await evidence.listEvidence(value.db, { findingId: result.findingId });
  assert.equal(proof.supporting.length, 1);
  assert.equal(proof.contradicting.length, 1);
}

async function recovery(value) {
  const id = await setup(value, 'resume');
  await authorize(value, id);
  const episode = await store.claim(value.db, { id, owner: 'previous' });
  const job = { id, mode: 'collect', sources: lease.sources, needle: lease.needle, maxBytes: 262144, expiresAt: episode.lease.expiresAt };
  await store.checkpoint(value.db, { id, owner: 'previous', worker: await execute(job) });
  await value.db.run('UPDATE daemon_research_episodes SET owner_pid = ? WHERE id = ?', 2147483647, id);
  const phases = [];
  const result = await service.execute(value.db, { id }, { execute: async input => { phases.push(input.mode); return execute(input); } });
  assert.equal(result.status, 'SOURCED');
  assert.deepEqual(phases, ['verify'], 'durable primary observation is not fetched again');
  const unknown = await setup(value, 'unknown');
  await authorize(value, unknown);
  await store.claim(value.db, { id: unknown, owner: 'lost' });
  await value.db.run('UPDATE daemon_research_episodes SET owner_pid = ? WHERE id = ?', 2147483647, unknown);
  await assert.rejects(service.execute(value.db, { id: unknown }, { execute: () => assert.fail('unknown work must not be redispatched') }), /outcome-unknown/);
  assert.equal((await service.get(value.db, unknown)).status, 'UNKNOWN');
  const verified = await setup(value, 'publish-only');
  await authorize(value, verified);
  const row = await store.claim(value.db, { id: verified, owner: 'previous' });
  const primaryJob = { ...job, id: verified, expiresAt: row.lease.expiresAt };
  await store.checkpoint(value.db, { id: verified, owner: 'previous', worker: await execute(primaryJob) });
  await store.beginVerification(value.db, { id: verified, owner: 'previous' });
  await store.verified(value.db, { id: verified, owner: 'previous', verification: await execute({ ...primaryJob, mode: 'verify' }) });
  await value.db.run('UPDATE daemon_research_episodes SET owner_pid = ? WHERE id = ?', 2147483647, verified);
  const published = await service.execute(value.db, { id: verified }, { execute: () => assert.fail('verified recovery must not fetch again') });
  assert.equal(published.status, 'SOURCED');
}

async function concurrencyAndHead(value) {
  const id = await setup(value, 'concurrent');
  await authorize(value, id);
  const settled = await Promise.allSettled([service.execute(value.db, { id }, { execute }), service.execute(value.db, { id }, { execute })]);
  assert.equal(settled.filter(row => row.status === 'fulfilled').length, 1);
  const stale = await setup(value, 'stale');
  await authorize(value, stale);
  await territories.updateHead(value.db, { id: value.context.territoryId, headSha: 'b'.repeat(40) });
  const result = await service.execute(value.db, { id: stale }, { execute: () => assert.fail('stale head must prevent network access') });
  assert.equal(result.status, 'UNKNOWN');
  assert.equal(result.reason, 'research-head-stale');
}

async function main() {
  const value = await fixture();
  try {
    await sourced(value);
    await refusals(value);
    await contradictions(value);
    await recovery(value);
    await concurrencyAndHead(value);
    console.log('Daemon bounded research: source provenance, independent verification, budget/HEAD refusals, contradictions and durable recovery passed.');
  } finally { await closeFixture(value); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
