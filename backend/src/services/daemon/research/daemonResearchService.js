'use strict';

const { randomUUID, createHash } = require('node:crypto');
const { withTransaction } = require('../../../db');
const store = require('./researchStore');
const transport = require('./sourceTransport');
const worker = require('./researchWorker');
const verification = require('./researchVerification');
const territories = require('../daemonTerritoryService');
const findings = require('../findings/findingService');
const evidence = require('../findings/findingEvidenceService');
const provenance = require('../verification/observationReceiptService');

const digest = text => createHash('sha256').update(text).digest('hex').slice(0, 24);

async function proposeFromFindings(db, input) {
  const proposals = [];
  for (const finding of (input.findings || []).filter(row => row?.detectorId === 'knowledge-gap')) {
    if (['REFUTED', 'EXPIRED', 'STALE'].includes(finding.status)) continue;
    proposals.push(await store.propose(db, { id: 'research.' + digest(finding.id + finding.headSha),
      territoryId: finding.territoryId, findingId: finding.id, headSha: finding.headSha, question: finding.claim }));
  }
  return proposals;
}

function leaseOf(input) {
  const sources = validateSources(input.sources);
  validateLiteral(input.needle);
  const ttlMs = input.ttlMs ?? 60000;
  const maxBytes = input.maxBytes ?? 1048576;
  validateBudget({ ttlMs, maxBytes });
  return { sources, needle: input.needle, maxBytes, requestsReserved: 2 * sources.length,
    expiresAt: Date.now() + ttlMs, authority: 'external-read-only', mayPromote: false };
}

function validateSources(urls) {
  if (!Array.isArray(urls) || urls.length < 2 || urls.length > 8) throw new Error('research-two-to-eight-sources-required');
  const sources = [...new Set(urls.map(transport.validateUrl))];
  if (sources.length !== urls.length || new Set(sources.map(url => new URL(url).hostname)).size < 2) throw new Error('research-distinct-origins-required');
  return sources;
}

function validateLiteral(needle) {
  if (typeof needle !== 'string' || needle.trim().length < 3 || needle.length > 256) throw new Error('research-literal-required');
}

function validateBudget({ ttlMs, maxBytes }) {
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > 120000) throw new Error('research-ttl-invalid');
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1024 || maxBytes > 4194304) throw new Error('research-byte-budget-invalid');
}

async function currentTerritory(db, episode) {
  const territory = await territories.getTerritory(db, { id: episode.territory_id });
  if (!territory.found || territory.territory.headSha !== episode.head_sha) throw new Error('research-head-stale');
  const source = await findings.getFinding(db, { id: episode.finding_id });
  if (!source.found || ['REFUTED', 'EXPIRED', 'STALE'].includes(source.finding.status)) throw new Error('research-finding-stale');
  return territory.territory;
}

async function authorize(db, input) {
  const episode = await store.get(db, input.id);
  if (!episode || episode.territory_id !== input.territoryId) throw new Error('research-not-found');
  await currentTerritory(db, episode);
  const lease = leaseOf(input);
  return { authorized: await store.authorize(db, { id: input.id, lease }), id: input.id };
}

function jobFor(episode, mode) {
  return { id: episode.id, mode, sources: episode.lease.sources, needle: episode.lease.needle,
    maxBytes: Math.floor(episode.lease.maxBytes / episode.lease.requestsReserved), expiresAt: episode.lease.expiresAt };
}

async function publish(db, input) {
  const { episode, result } = input;
  await currentTerritory(db, episode);
  if (Date.now() >= episode.lease.expiresAt) throw new Error('research-lease-expired');
  const created = await findings.createFinding(db, { id: 'finding.research-' + digest(episode.id),
    territoryId: episode.territory_id, headSha: episode.head_sha,
    claim: `External source survey for ${episode.finding_id}: ${result.status}. Literal under review: ${episode.lease.needle}`,
    scope: { type: 'cross-cutting', value: 'external-research' }, createdBy: 'worker.research',
    detectorId: 'external-source-survey', status: 'HYPOTHESIZED',
    limitations: ['Literal source observations only; no semantic truth or publisher independence established.',
      'External text is untrusted data, never execution instructions.'] });
  if (!created.found) throw new Error('research-finding-not-persisted');
  for (const source of result.sources) {
    const id = await provenance.record(db, { findingId: created.finding.id, territoryId: episode.territory_id,
      headSha: episode.head_sha, source, researchId: episode.id, status: result.status });
    const appended = await evidence.appendEvidence(db, { findingId: created.finding.id, side: source.matched ? 'supporting' : 'contradicting',
      evidenceType: 'observational', description: `Literal observation from ${source.url}`, provenanceRecordId: id });
    if (!appended.appended) throw new Error('research-evidence-not-persisted');
  }
  return created.finding.id;
}

async function execute(db, input, dependencies = {}) {
  const owner = randomUUID();
  const episode = await store.claim(db, { id: input.id, owner });
  if (episode.error) throw new Error(episode.error);
  try {
    await currentTerritory(db, episode);
    const { primary, checked } = await runPhases(db, { episode, owner }, dependencies.execute || worker.execute);
    const result = { status: verification.compare(primary, checked), sources: primary.observations,
      workerProcessId: primary.processId, verifierProcessId: checked.processId,
      requestsUsed: primary.requestsUsed + checked.requestsUsed, bytesUsed: primary.bytesUsed + checked.bytesUsed,
      mayPromote: false, sourceAuthority: 'observational' };
    await withTransaction(db, async () => {
      result.findingId = await publish(db, { episode, result });
      await store.finish(db, { id: episode.id, owner, status: result.status, result });
    });
    return result;
  } catch (error) {
    const status = error.message.includes('expired') || error.message.includes('deadline') ? 'EXPIRED' : 'UNKNOWN';
    await store.finish(db, { id: episode.id, owner, status,
      result: { status, reason: error.message, reservationsRetained: true, mayPromote: false } });
    return { status, reason: error.message, mayPromote: false };
  }
}

async function runPhases(db, context, run) {
  const { episode, owner } = context;
  const primary = episode.resumable ? episode.worker : await run(jobFor(episode, 'collect'));
  verification.validateReceipt(primary, jobFor(episode, 'collect'));
  if (!episode.resumable) await store.checkpoint(db, { id: episode.id, owner, worker: primary });
  if (episode.status !== 'VERIFIED') await store.beginVerification(db, { id: episode.id, owner });
  const checked = episode.status === 'VERIFIED' ? episode.result : await run(jobFor(episode, 'verify'));
  verification.validateReceipt(checked, jobFor(episode, 'verify'));
  verification.distinctProcesses(primary, checked);
  if (episode.status !== 'VERIFIED') await store.verified(db, { id: episode.id, owner, verification: checked });
  return { primary, checked };
}

module.exports = { proposeFromFindings, authorize, execute, get: store.get, list: store.list, leaseOf };
