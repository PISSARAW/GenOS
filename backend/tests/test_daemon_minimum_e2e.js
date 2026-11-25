'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
const cycle = require('../src/services/daemon/residentDaemonCycleService');
const bridge = require('../src/services/daemon/daemonEventBridgeService');
const findings = require('../src/services/daemon/findings/findingService');
const compiler = require('../src/services/daemon/handoff/handoffCompilerService');
const feedback = require('../src/services/daemon/handoff/handoffFeedbackService');
const verifier = require('../src/services/daemon/verification/verifierService');

const EXPECTED = {
  security: 'secret-exposure', contract: 'contract-drift', dependency: 'broken-import',
  documentation: 'stale-documentation', historian: 'repeated-failure',
  chaperone: 'unintegrated-component', metabolic: 'resource-anomaly',
  cross_repo: 'cross-repo-drift', repair: 'test-regression', deep_research: 'knowledge-gap'
};

function write(value, file, content) {
  fs.writeFileSync(path.join(value.root, file), content);
}

async function emit(adapter, event) {
  const result = await bridge.ingestEvent(adapter, { territoryId: 'territory.completion', ...event });
  assert.equal(result.ingested, true);
  assert.equal(result.logged, true);
  return result;
}

async function seed(value) {
  value.secret = ['sk', 'live', 'syntheticfixture'].join('-');
  write(value, 'secret.js', JSON.stringify(value.secret));
  write(value, 'component.js', 'module.exports = 1;\n');
  write(value, 'probe.test.js', 'module.exports = true;\n');
  await cycle.runCycle(value.context);
  const producer = bridge.createBridge({ db: value.db });
  for (const type of ['TEST_FAILED', 'TEST_RECOVERED', 'TEST_FAILED', 'TEST_FAILED']) {
    await emit(producer, { type, payload: { file: 'probe.test.js' } });
  }
  await emit(producer, { type: 'AGENT_FAILED', payload: { file: 'probe.js', contractDrift: true,
    peerTerritoryId: 'territory.peer', contract: 'shared-api', expectedHash: 'a'.repeat(64), actualHash: 'b'.repeat(64) } });
  await emit(producer, { type: 'RESOURCE_ORPHANED', payload: { file: 'probe.js' } });
  await emit(producer, { type: 'KNOWLEDGE_STALE', payload: { file: 'probe.js' } });
  value.adapter = bridge.createBridge({ ...value.context, deferInvestigation: true });
  await emit(value.adapter, { type: 'TERRITORY_FILE_CHANGED',
    payload: { files: ['probe.js', 'secret.js', 'component.js'] } });
}

async function observationsReachHandoff(value) {
  const result = await cycle.runCycle(value.context);
  assert.equal(result.investigation.investigated, true);
  const stored = await findings.listFindings(value.db, { territoryId: value.context.territoryId });
  const entered = await emit(value.adapter, { type: 'ORCHESTRATOR_ENTERED', payload: { mission: 'inspect territorial anomalies' } });
  assert.ok(entered.handoffSignal?.briefId);
  const fetched = await compiler.getBrief(value.db, { briefId: entered.handoffSignal.briefId });
  assert.equal(fetched.found, true);
  for (const [family, detector] of Object.entries(EXPECTED)) {
    const finding = stored.find(row => row.detectorId === detector);
    assert.ok(finding, family + ' produces a persisted observation');
    assert.ok(finding.hypothesisId, family + ' reaches the durable hypothesis ledger');
    assert.ok(finding.limitations.length > 0);
    const evidence = await value.db.get(`SELECT p.id FROM daemon_finding_evidence e
      JOIN provenance_records p ON p.id = e.provenance_record_id WHERE e.finding_id = ?`, finding.id);
    assert.ok(evidence, family + ' has persisted provenance');
    assert.ok(fetched.brief.findings.some(row => row.id === finding.id), family + ' reaches the brief');
    const recorded = await feedback.recordFeedback(value.db, { briefId: fetched.brief.briefId, findingId: finding.id, verdict: 'USED' });
    assert.equal(recorded.recorded, true);
  }
  assert.equal(JSON.stringify(fetched).includes(value.secret), false, 'briefs redact secret values');
  assert.equal((await feedback.markBriefConsumed(value.db, { briefId: fetched.brief.briefId })).consumed, true);
  const count = stored.length;
  await cycle.runCycle(value.context);
  assert.equal((await findings.listFindings(value.db, { territoryId: value.context.territoryId })).length, count,
    'repeated investigation does not duplicate findings');
  value.observed = stored;
}

async function sourceRecoveries(value) {
  write(value, 'missing.js', 'module.exports = true;\n');
  write(value, 'secret.js', 'module.exports = "vault reference";\n');
  write(value, 'secret.test.js', 'module.exports = true;\n');
  write(value, 'component.test.js', 'module.exports = true;\n');
  write(value, 'probe.md', 'Updated module documentation.\n');
  await emit(value.adapter, { type: 'TERRITORY_FILE_CHANGED', now: Date.now() + 6000,
    payload: { files: ['missing.js', 'secret.js', 'secret.test.js', 'component.test.js', 'probe.md'] } });
  await cycle.runCycle(value.context);
  const refreshed = await compiler.compileBrief(value.db, { territoryId: value.context.territoryId,
    mission: 'inspect territorial anomalies' });
  for (const detector of ['broken-import', 'secret-exposure', 'unintegrated-component', 'stale-documentation']) {
    const prior = value.observed.find(row => row.detectorId === detector);
    const current = await findings.getFinding(value.db, { id: prior.id });
    assert.equal(current.finding.status, 'REFUTED', detector + ' is revised after recovery');
    assert.equal(refreshed.brief.findings.some(row => row.id === prior.id), false,
      detector + ' is removed from the active handoff after recovery');
  }
}

async function headFreshness(value) {
  await emit(value.adapter, { type: 'TERRITORY_COMMIT', headSha: 'b'.repeat(40), payload: { changedFiles: [] } });
  const prior = value.observed.find(row => row.detectorId === 'knowledge-gap');
  const current = await findings.getFinding(value.db, { id: prior.id });
  assert.equal(current.finding.status, 'STALE');
  const result = await verifier.verifyFinding(value.db, { findingId: prior.id, daemonId: value.context.daemonId });
  assert.equal(result.transition, 'STALE');
  const refreshed = await compiler.compileBrief(value.db, { territoryId: value.context.territoryId });
  assert.equal(refreshed.brief.headSha, 'b'.repeat(40));
  assert.ok(refreshed.brief.stalenessWarnings.length > 0, 'handoff exposes stale knowledge');
}

async function cleanTerritory() {
  const value = await fixture();
  try {
    write(value, 'probe.js', 'module.exports = true;\n');
    write(value, 'probe.test.js', 'module.exports = true;\n');
    await cycle.runCycle(value.context);
    const adapter = bridge.createBridge({ ...value.context, deferInvestigation: true });
    await emit(adapter, { type: 'TERRITORY_FILE_CHANGED', payload: { files: ['probe.js', 'probe.md', 'probe.test.js'] } });
    const result = await cycle.runCycle(value.context);
    assert.deepEqual(result.investigation.findings, [], 'a covered clean change produces no anomaly');
  } finally { await closeFixture(value); }
}

async function documentationOrdering() {
  const value = await fixture();
  try {
    write(value, 'probe.js', 'module.exports = true;\n');
    write(value, 'probe.test.js', 'module.exports = true;\n');
    await cycle.runCycle(value.context);
    await emit(bridge.createBridge({ db: value.db }), { type: 'TERRITORY_FILE_CHANGED', payload: { file: 'probe.md' } });
    const adapter = bridge.createBridge({ ...value.context, deferInvestigation: true });
    await emit(adapter, { type: 'TERRITORY_FILE_CHANGED', payload: { file: 'probe.js' } });
    const first = await cycle.runCycle(value.context);
    const candidate = first.investigation.findings.find(row => row.detectorId === 'stale-documentation');
    assert.ok(candidate, 'documentation updated before the source does not clear a later drift candidate');
    assert.equal((await findings.getFinding(value.db, { id: candidate.id })).finding.status, 'HYPOTHESIZED');
    await emit(adapter, { type: 'TERRITORY_COMMIT', headSha: 'a'.repeat(40),
      payload: { changedFiles: ['probe.js', 'probe.md'] } });
    await cycle.runCycle(value.context);
    assert.equal((await findings.getFinding(value.db, { id: candidate.id })).finding.status, 'REFUTED',
      'source and documentation updated in the same commit clear the temporal drift candidate');
  } finally { await closeFixture(value); }
}

async function main() {
  await cleanTerritory();
  await documentationOrdering();
  const value = await fixture();
  try {
    await seed(value);
    await observationsReachHandoff(value);
    await sourceRecoveries(value);
    await headFreshness(value);
    console.log('Daemon minimum E2E: ten phenotype observations, provenance, handoff, feedback, recovery and HEAD freshness passed.');
  } finally { await closeFixture(value); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
