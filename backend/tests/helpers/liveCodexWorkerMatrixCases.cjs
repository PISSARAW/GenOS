'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { report } = require('./codexWorkerContractFixture.cjs');
const { fixtures, missionFor } = require('./nativeWorkerFixtures');
const registry = require('../../src/services/agents/workerExecutorRegistry');

function specification(kind, index) {
  const expected = 31 + index + 47;
  const payload = report(kind);
  payload.claims[0].statement = 'Replace this statement with PROBE_SUM=<computed sum>.';
  const task = `Contract qualification only. No tools. Compute ${31 + index} + 47. `
    + 'Return one JSON report using this template; replace the claim statement as instructed, '
    + `retain the typed contract fields and mission references: ${JSON.stringify(payload)}`;
  return { kind, task, expected, payload, nicheDomain: 'audit',
    hostContractId: 'host', hostCapabilities: ['deterministic_procedure'] };
}

function negativePayload(kind) {
  const payload = report(kind);
  const mutate = {
    resident_daemon: () => { delete payload.territoryReport; },
    bounded_worker: () => { payload.scopeCompletion.completedRefs = ['invented://receipt']; },
    adaptive_worker: () => { payload.strategyTrace[0].strategy = 'unassigned_strategy'; },
    specialist: () => { payload.specialtyAssessment.niche = 'wrong_niche'; },
    symbiotic_worker: () => { payload.hostContribution.hostContractId = 'wrong_host'; },
    liaison_worker: () => { payload.handoff.recipientAcknowledged = true; },
    sub_orchestrator: () => { payload.childSummaries = [{ childId: 'invented-child', outcome: 'success', evidence: ['mission'] }]; },
    recovery_worker: () => {}
  };
  if (mutate[kind]) mutate[kind]();
  else payload.workerArtifact.type = 'wrong_artifact_type';
  return payload;
}

function exactSchema(value) {
  if (Array.isArray(value)) return { type: 'array', minItems: value.length, maxItems: value.length,
    items: value.length ? exactSchema(value[0]) : { type: 'string' } };
  if (value && typeof value === 'object') return { type: 'object', additionalProperties: false,
    required: Object.keys(value), properties: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, exactSchema(v)])) };
  return { type: typeof value, enum: [value] };
}

function relay(directory, payload) {
  const schema = path.join(directory, 'negative-schema.json');
  const executable = process.env.CODEX_EXECUTABLE;
  const script = path.join(directory, 'real-codex-schema-relay.cjs');
  fs.writeFileSync(schema, JSON.stringify(exactSchema(payload), null, 2));
  fs.writeFileSync(script, `'use strict';const {spawn}=require('node:child_process');`
    + `const args=process.argv.slice(2);if(args[0]==='exec')args.splice(args.at(-1)==='-'?args.length-1:args.length,0,'--output-schema',${JSON.stringify(schema)});`
    + `const child=spawn(${JSON.stringify(executable)},args,{stdio:'inherit',env:process.env,windowsHide:true});`
    + "child.on('error',e=>{console.error(e);process.exitCode=1;});child.on('exit',code=>{process.exitCode=code??1;});");
  return script;
}

function completed(result) {
  assert.equal(result.code, 0, result.stderr.slice(-1500));
  const event = result.events.findLast(e => e.eventType === 'AGENT_COMPLETED');
  assert(event, 'Actual runtime completion required');
  return event.payload.evidenceReport || event.payload.report || event.payload;
}

async function nativeProof(world, kind) {
  const directory = path.join(world.directory, kind, 'native');
  fs.mkdirSync(directory, { recursive: true });
  const methods = fixtures(directory);
  if (kind === 'recovery_worker') fs.writeFileSync(path.join(directory, 'state.txt'), 'damaged');
  const mission = missionFor(kind, methods[kind], directory);
  const result = await registry.executeNativeWorker(kind, methods[kind], {
    db: world.db, mission, deadline: Date.now() + 120000 });
  const evidenceReport = require('../../src/services/agents/workerDeterministicReports').reportFor(kind, result);
  require('../../src/services/agents/workerArtifactContract').validateWorkerArtifact({ events: [{ evidenceReport }] }, mission);
  const checks = {
    procedural_executor: () => { assert.equal(result.output.sum, 10); assert.equal(result.output.found, true); },
    formal_worker: () => { assert.equal(result.result, 'proved'); assert.equal(result.derivation.left.value, '8'); },
    math_worker: () => { assert.equal(result.output.I_2, 'pi/2'); assert.equal(result.output.I_3, '21599*pi/43200'); },
    recovery_worker: () => { assert.equal(fs.readFileSync(path.join(directory, 'state.txt'), 'utf8'), 'checkpoint'); }
  };
  checks[kind]();
  fs.writeFileSync(path.join(directory, 'proof.json'), JSON.stringify({ mission, result, evidenceReport, independentCheck: true }, null, 2));
  return { method: methods[kind].methodId, artifactValidated: true, independentCheck: true };
}

module.exports = { specification, negativePayload, relay, completed, nativeProof };
