'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fixture = require('./helpers/authoritativeEvidenceFixture');
const semantic = require('../src/services/biologicalSemanticValidationService');
const metapopulation = require('../src/services/metapopulation/metapopulationMissionResultService');

function report(answer = 'authoritative answer') {
  return { outcome: 'success', answer,
    semanticClaims: [{ subject: 'scope', predicate: 'bound', value: true, evidence: ['receipt:1'] }] };
}

async function ambiguityFailsClosed() {
  const records = ['first', 'second'].map((runId) => fixture.record({
    workerId: 'worker-a', missionId: 'mission-a', runId, report: report(runId)
  }));
  const result = await semantic.validate(fixture.database(records),
    { members: [{ workerId: 'worker-a' }], missionId: 'mission-a' });
  assert.equal(result.status, 'incomplete');
  assert.equal(result.coveredWorkers, 0);
}

async function foreignMissionFailsClosed() {
  const db = fixture.database([fixture.record({ workerId: 'worker-b', missionId: 'mission-old',
    runId: 'old-run', report: report('stale success') })]);
  const member = { workerId: 'worker-b', role: 'solver', mission: 'Return a checked answer.' };
  const result = await metapopulation.read(db, { member, missionId: 'mission-current' });
  assert.equal(result.status, 'unverified');
  assert.equal(result.verified, false);
  assert.equal(result.answer, null);
}

async function idleWorkerPreservesStructuredAnswer() {
  const statement = JSON.stringify({ A: 7, B: 11, C: 3, D: 3, E: 5, N: 99 });
  const db = fixture.database([fixture.record({ workerId: 'worker-json', missionId: 'mission-json',
    runId: 'json-run', report: { outcome: 'success', claims: [{ statement, evidence: ['mission'] }] }
  })], { 'worker-json': 'idle' });
  const member = { workerId: 'worker-json', role: 'solver', mission: 'Assigned method: prompt_defined.' };
  const result = await metapopulation.read(db, { member, missionId: 'mission-json' });
  assert.equal(result.status, 'completed');
  assert.equal(result.verified, true);
  assert.equal(result.answer, statement);
  const foreign = await metapopulation.read(db, { member, missionId: 'other-mission' });
  assert.equal(foreign.verified, false);
  assert.equal(foreign.answer, null);
}

async function rhizomeRejectsForeignEvidence() {
  const coordinationPath = require.resolve('../src/services/rhizomeCoordinationService');
  require.cache[coordinationPath] = { id: coordinationPath, filename: coordinationPath,
    loaded: true, exports: { graphSnapshot: async () => ({ nodes: [], edges: [], graphVersion: 1 }),
      addCapabilityNode: async () => undefined, addCapabilityEdge: async () => undefined } };
  const servicePath = path.resolve(__dirname, '../src/services/rhizome/rhizomeMissionResultService.js');
  delete require.cache[servicePath];
  const rhizome = require(servicePath);
  const db = fixture.database([fixture.record({ workerId: 'worker-c', missionId: 'mission-foreign',
    runId: 'foreign-run', report: report('{"answer":"stale","capabilities":[],"unknownDependencies":[],"interfaces":[],"assumptions":[],"evidence":["x"]}') })]);
  const result = await rhizome.collect(db, { sessionId: 'session-a',
    workers: [{ workerId: 'worker-c', role: 'branch' }], missionId: 'mission-current' });
  assert.equal(result.status, 'partial');
  assert.equal(result.complete, false);
  assert.equal(result.branches[0].evidenceEventId, null);
  const structured = { ...report('checked arithmetic'),
    claims: [{ statement: '{"N":99}', evidence: ['mission'] }],
    capabilities: [{ id: 'arithmetic', label: 'Bounded arithmetic' }],
    unknownDependencies: [], interfaces: [], assumptions: [], evidence: ['mission'] };
  const ownDb = fixture.database([fixture.record({ workerId: 'worker-own', missionId: 'mission-current',
    runId: 'own-run', report: structured, budgetAssessment: { satisfied: true } })], { 'worker-own': 'idle' });
  const own = await rhizome.collect(ownDb, { sessionId: 'session-a',
    workers: [{ workerId: 'worker-own', role: 'branch' }], missionId: 'mission-current' });
  assert.equal(own.complete, true);
  assert.equal(own.branches[0].answer, 'checked arithmetic');
  assert.equal(own.graph.nodes.length, 0, 'The mocked graph does not replace the native completion gate.');
}

async function main() {
  await ambiguityFailsClosed();
  await foreignMissionFailsClosed();
  await idleWorkerPreservesStructuredAnswer();
  await rhizomeRejectsForeignEvidence();
  console.log('Specialized result correlation: PASS');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
