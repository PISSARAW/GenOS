'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const worldService = require('./helpers/liveCodexQualificationWorld.cjs');
const cases = require('./helpers/liveCodexWorkerMatrixCases.cjs');
const { run } = require('./qualify_codex_worker_contracts.cjs');
const { KINDS } = require('../src/services/agents/workerKindService');
const { ALWAYS_NATIVE } = require('../src/services/agents/workerExecutorRegistry');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function configuration() {
  assert.equal(process.env.GENOS_LIVE_CODEX_QUALIFICATION, '1');
  const directory = process.env.GENOS_LIVE_CODEX_EVIDENCE_ROOT;
  for (const item of [directory, process.env.GENOS_PERSISTENT_CODEX_HOME, process.env.CODEX_EXECUTABLE]) {
    assert(item && path.isAbsolute(item), 'Absolute live configuration required');
  }
  const version = spawnSync(process.env.CODEX_EXECUTABLE, ['--version'], { encoding: 'utf8' });
  assert.equal(version.status, 0);
  assert.match(version.stdout, /^codex-cli /);
  return { directory, cli: version.stdout.trim(), executable: process.env.CODEX_EXECUTABLE };
}

function assertGuard(result) {
  assert.equal(result.code, 1, 'Invalid report must not succeed');
  assert(!result.events.some(e => e.eventType === 'AGENT_COMPLETED'));
  assert(result.events.some(e => e.action === 'WORKER_CONTRACT_GUARD'),
    'Require contract refusal, rather than a model refusal or budget failure');
}

async function negative(group, member, spec) {
  const payload = cases.negativePayload(spec.kind);
  const directory = path.join(group.directory, spec.kind);
  fs.mkdirSync(directory, { recursive: true });
  const executable = process.env.CODEX_EXECUTABLE;
  process.env.CODEX_EXECUTABLE = cases.relay(directory, payload);
  try {
    const task = `Negative contract validator test. No tools. Emit this exact payload without repair: ${JSON.stringify(payload)}`;
    const result = await run(group, worldService.mission(group, member, { ...spec, task }), spec.kind + '/negative');
    assertGuard(result);
    assert(result.events.some(e => e.payload?.type === 'turn.started'), 'Real model turn required for report refusal');
    return { passed: true, guards: result.events.filter(e => e.action === 'WORKER_CONTRACT_GUARD') };
  } finally { process.env.CODEX_EXECUTABLE = executable; }
}

async function liaison(group, report) {
  const task = 'No tools. Read the actual worker dossier below. Return JSON outcome success, claims with statement '
    + 'RECEIVED:<the handoff item summary>, evidence ["mission"], uncertainties []. '
    + 'Do not claim acknowledgement by target group. Worker dossier: ' + JSON.stringify(report);
  const result = await run(group, worldService.mission(group, { id: group.parentId }, {
    kind: 'liaison_worker', task }), 'liaison_worker/parent-reception');
  const parent = cases.completed(result);
  const marker = report.handoff.items[0].summary;
  assert(parent.claims.some(c => c.statement === 'RECEIVED:' + marker));
  return { parentReceivedDossier: true, reportHash: hash(report),
    parentReportHash: hash(parent), recipientAcknowledged: false, publicationTest: 'not_exercised' };
}

async function subgraphInput(group, spec) {
  const childSpec = cases.specification('bounded_worker', 25);
  const member = await worldService.worker(group, childSpec);
  const result = await run(group, worldService.mission(group, member, childSpec), 'sub_orchestrator/parent-mediated-child');
  const report = cases.completed(result);
  assert(report.claims.some(c => c.statement === 'PROBE_SUM=' + childSpec.expected));
  // The parent launches this helper. The sub-orchestrator has no direct spawn grant.
  spec.payload.childSummaries = [];
  spec.task += ' A real helper was launched by the parent; incorporate its result in your claim. '
    + 'Keep childSummaries empty because this contract grants zero directly delegated children. '
    + `Parent-mediated helper dossier: ${JSON.stringify({ childId: member.id, report })}`;
  return { childId: member.id, reportHash: hash(report), directDelegationGranted: false };
}

async function positive(group, member, spec) {
  if (spec.kind === 'liaison_worker') {
    spec.payload.handoff.items = [{ sourceRef: 'mission', summary: randomUUID() }];
    spec.task += ' Preserve this handoff item exactly: ' + JSON.stringify(spec.payload.handoff.items);
  }
  const result = await run(group, worldService.mission(group, member, spec), spec.kind + '/positive');
  const report = cases.completed(result);
  assert(report.claims.some(c => c.statement === 'PROBE_SUM=' + spec.expected), 'Independent arithmetic input check');
  if (spec.kind === 'liaison_worker') return liaison(group, report);
  return { passed: true, reportHash: hash(report) };
}

async function qualify(world, kind, index) {
  const group = await worldService.collective(world, { ...worldService.budget(160000), latencyMs: 600000 });
  const spec = cases.specification(kind, index);
  const row = { kind, scopeId: group.scope.id, passed: false };
  try {
    if (kind === 'sub_orchestrator') row.parentMediation = await subgraphInput(group, spec);
    const member = await worldService.worker(group, spec);
    if (ALWAYS_NATIVE.has(kind)) {
      const result = await run(group, worldService.mission(group, member, spec), kind + '/codex-admission');
      assert.equal(result.code, 1);
      assert(!result.events.some(e => e.payload?.type === 'turn.started'));
      assert(result.stderr.includes('requires its native executor') || result.events.some(e => /requires its native executor/.test(e.detail)));
      row.codexAdmission = 'refused_before_model';
      row.native = await cases.nativeProof(world, kind);
    } else {
      if (kind === 'recovery_worker') row.native = await cases.nativeProof(world, kind);
      else row.positive = await positive(group, member, spec);
      row.negative = await negative(group, member, spec);
    }
    row.passed = true;
  } catch (error) { row.error = error.stack; }
  row.budget = await worldService.status(group);
  row.sessions = await world.db.all('SELECT * FROM experimental_model_budget_sessions WHERE scope_id=?', group.scope.id);
  assert.equal(row.budget.costUsd, null);
  assert.equal(row.budget.observedTokens, row.sessions.reduce((sum, session) => sum + session.observed_tokens, 0));
  const directory = path.join(world.directory, kind);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'qualification.json'), JSON.stringify(row, null, 2));
  console.log(JSON.stringify({ kind, passed: row.passed, error: row.error?.split('\n')[0], tokens: row.budget.observedTokens }));
  return row;
}

function writeReport(config, rows) {
  const completed = rows.length === Object.keys(KINDS).length && rows.every(row => row.passed);
  const result = { ...config, completed, generatedAt: new Date().toISOString(), rows,
    observedTokens: rows.reduce((sum, row) => sum + row.budget.observedTokens, 0),
    limitation: 'Contract controls and simple input oracle only; no general domain competence claim. No direct Liaison publication tested.' };
  fs.writeFileSync(path.join(config.directory, 'qualification.json'), JSON.stringify(result, null, 2));
  const lines = ['# Qualification des contrats avec le vrai Codex', '',
    `CLI : ${config.cli}. Mode : experimental_tokens_duration, USD inconnu.`, '',
    '| Worker | Contrôles | Tokens observés |', '|---|---|---:|',
    ...rows.map(row => `| ${row.kind} | ${row.passed ? 'PASS' : 'NON CONCLUANT'} | ${row.budget.observedTokens} |`), '',
    'Chaque type possède un périmètre collectif distinct, partagé avec ses sessions enfant/parent. Aucun budget n’est réinitialisé après échec.', '',
    'Les trois types exclusivement natifs sont refusés avant modèle puis exécutés nativement avec vérification indépendante.',
    'Recovery exige une restauration native ; un reçu déclaré par Codex est refusé.',
    'Liaison : dossier réellement lu par le parent ; faux accusé refusé. La publication MCP précédemment bloquée reste non qualifiée.',
    'Le sous-orchestrateur utilise un helper lancé par le parent ; son contrat ne lui accorde aucun spawn direct.',
    'Portée : contrats observables et petit oracle de calcul ; aucune certification des compétences générales ou du raisonnement caché.', ''];
  fs.writeFileSync(path.join(config.directory, 'rapport.md'), lines.join('\n'));
  return completed;
}

async function main() {
  const config = configuration();
  const world = await worldService.create(config.directory);
  const rows = [];
  const selected = process.argv[2];
  const kinds = selected ? selected.split(',') : Object.keys(KINDS);
  assert(kinds.every(kind => Object.hasOwn(KINDS, kind)));
  try {
    for (const [index, kind] of kinds.entries()) {
      rows.push(await qualify(world, kind, index));
      writeReport(config, rows);
    }
  } finally { await worldService.close(); }
  if (!writeReport(config, rows)) process.exitCode = 1;
}

if (require.main === module) main().catch(error => { console.error(error.stack); process.exitCode = 1; });
module.exports = { qualify, writeReport };
