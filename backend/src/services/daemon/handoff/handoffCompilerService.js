'use strict';

/**
 * Handoff Compiler — ADR 0034 D11.
 *
 * Sur ORCHESTRATOR_ENTERED, compile un TerritoryBrief orienté
 * mission depuis l'état territorial (graphe, findings, stigmergie)
 * et le persiste. Retourne le brief + le signal zero-text
 * TERRITORY_BRIEF_READY à publier sur le Signal Plane.
 * Le brief complet n'est récupéré que sur demande explicite.
 */

const crypto = require('node:crypto');
const { migrateDaemonHandoffs } = require('../../../db/migrations/migrateDaemonHandoffs');
const { migrateDaemonFindings } = require('../../../db/migrations/migrateDaemonFindings');
const territoryService = require('../daemonTerritoryService');
const findingService = require('../findings/findingService');
const graphStore = require('../cartography/graphStore');
const stigmergyService = require('../daemonStigmergyService');
const phenotypeService = require('../specialization/phenotypeService');
const relevance = require('./handoffRelevanceService');
const feedbackService = require('./handoffFeedbackService');

const MAX_BRIEF_FINDINGS = 20;
const MAX_DEAD_ENDS = 10;
const MAX_TESTS = 50;
const MAX_ARCHITECTURE_REFS = 20;

function briefIdFor(territoryId, headSha, mission) {
  const base = `${territoryId}|${headSha}|${mission || ''}`;
  const hash = crypto.createHash('sha256').update(base).digest('hex').slice(0, 12);
  return `brief-${hash}`;
}

async function openFindings(db, territoryId) {
  const rows = await db.all(
    `SELECT f.*,
       (SELECT COUNT(*) FROM daemon_finding_evidence e WHERE e.finding_id = f.id AND e.side = 'supporting') AS supporting,
       (SELECT COUNT(*) FROM daemon_finding_evidence e WHERE e.finding_id = f.id AND e.side = 'contradicting') AS contradicting
     FROM daemon_findings f
     WHERE f.territory_id = ? AND f.status NOT IN ('REFUTED', 'EXPIRED')
     ORDER BY f.updated_at DESC`,
    territoryId
  );
  return rows || [];
}

async function deadEnds(db, territoryId) {
  const rows = await db.all(
    `SELECT id, claim, scope_type, scope_value, updated_at FROM daemon_findings
     WHERE territory_id = ? AND status = 'REFUTED'
     ORDER BY updated_at DESC LIMIT ${MAX_DEAD_ENDS}`,
    territoryId
  );
  return rows || [];
}

async function testPaths(db, territoryId) {
  const nodes = await graphStore.listNodes(db, { territoryId });
  return (nodes || []).filter((n) => n.kind === 'test').map((n) => n.path).slice(0, MAX_TESTS);
}

async function graphSummary(db, territoryId) {
  const counts = await graphStore.countGraph(db, { territoryId });
  const nodes = await graphStore.listNodes(db, { territoryId });
  const symbols = (nodes || []).filter((n) => n.kind === 'symbol').length;
  const files = (nodes || []).filter((node) => ['file', 'test'].includes(node.kind)).length;
  return { files, symbols, edges: counts.edges };
}

async function architectureRefs(db, territoryId) {
  const nodes = await graphStore.listNodes(db, { territoryId });
  return (nodes || []).filter((node) => node.kind === 'file' && isArchitecturePath(node.path))
    .slice(0, MAX_ARCHITECTURE_REFS)
    .map((node) => ({ path: node.path, headSha: node.head_sha || null }));
}

async function missionFileRefs(db, job) {
  const mission = String(job.mission || '').toLowerCase();
  const nodes = await graphStore.listNodes(db, { territoryId: job.territoryId });
  return nodes.filter((node) => ['file', 'test'].includes(node.kind) && typeof node.path === 'string')
    .filter((node) => mission.includes(node.path.toLowerCase()))
    .slice(0, MAX_ARCHITECTURE_REFS)
    .map((node) => ({ path: node.path, hash: node.hash || null }));
}

function isArchitecturePath(path) {
  return typeof path === 'string' && (
    /(^|\/)(AGENTS\.md|README(?:\.[^/]*)?|package\.json|Cargo\.toml)$/i.test(path)
    || /^docs\/(?:adr|01-concepts)\//i.test(path)
  );
}

function regressionFindings(ranked) {
  return ranked.filter((item) => ['REPAIRABLE', 'REPRODUCED', 'CAUSALLY_SUPPORTED'].includes(item.finding.status))
    .slice(0, 10).map(toBriefFinding);
}

function contradictionFindings(ranked) {
  return ranked.filter((item) => Number(item.finding.contradicting) > 0)
    .slice(0, 10).map(toBriefFinding);
}

function stalenessWarnings(territory, findings) {
  const warnings = [];
  if (territory.state === 'STALE') warnings.push('territory head advanced since last survey — brief may be partial');
  for (const finding of findings || []) {
    if (finding.status === 'STALE') {
      const short = finding.head_sha ? finding.head_sha.slice(0, 8) : 'unknown';
      warnings.push(`finding ${finding.id} is stale (head ${short})`);
    }
  }
  return warnings;
}

function toBriefFinding(ranked) {
  return {
    id: ranked.finding.id,
    claim: ranked.finding.claim,
    status: ranked.finding.status,
    scope: { type: ranked.finding.scope_type, value: ranked.finding.scope_value },
    score: ranked.score,
    supporting: ranked.finding.supporting,
    contradicting: ranked.finding.contradicting,
    limitations: JSON.parse(ranked.finding.limitations_json || '[]')
  };
}

async function compileBrief(db, args) {
  if (!db || !args || !args.territoryId) return { compiled: false, reason: 'args-required' };
  await migrateDaemonHandoffs(db);
  await migrateDaemonFindings(db);
  const stored = await territoryService.getTerritory(db, { id: args.territoryId });
  if (!stored.found) return { compiled: false, reason: 'unknown-territory' };
  const territory = stored.territory;
  const findings = await openFindings(db, args.territoryId);
  const demoted = await feedbackService.getDemotedFindings(db, args.territoryId);
  const demotedIds = new Set(demoted.map((d) => d.findingId));
  const filteredFindings = findings.filter((f) => !demotedIds.has(f.id));
  const ranked = relevance.rankFindings(filteredFindings, { mission: args.mission });
  const brief = await buildBrief(db, { args, territory, ranked });
  await db.run(
    `INSERT INTO daemon_handoffs (id, territory_id, head_sha, mission, relevance_class, brief_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET relevance_class = excluded.relevance_class,
       brief_json = excluded.brief_json, status = 'READY', created_at = datetime('now')`,
    brief.briefId,
    args.territoryId,
    territory.headSha,
    args.mission || null,
    brief.relevanceClass,
    JSON.stringify(brief)
  );
  return { compiled: true, brief, signal: toReadySignal(brief) };
}

async function buildBrief(db, job) {
  const { args, territory, ranked } = job;
  const top = ranked.slice(0, MAX_BRIEF_FINDINGS);
  const briefId = briefIdFor(args.territoryId, territory.headSha, args.mission);
  const attention = await stigmergyService.readAttention(db, { territoryId: args.territoryId, limit: 5 });
  const phenotypes = await activePhenotypeSection(db, args.territoryId);
  const refs = await architectureRefs(db, args.territoryId);
  const missionFiles = await missionFileRefs(db, { territoryId: args.territoryId, mission: args.mission });
  const tests = await testPaths(db, args.territoryId);
  const deadEndRows = await deadEnds(db, args.territoryId);
  const externalResearch = await researchSection(db, territory);
  const findingRows = top.map(toBriefFinding);
  const staleSections = [];
  if (territory.state === 'STALE') staleSections.push('territory-index');
  if (ranked.some((item) => item.finding.status === 'STALE')) staleSections.push('findings');
  const summary = await graphSummary(db, args.territoryId);
  return {
    briefId,
    territoryId: args.territoryId,
    headSha: territory.headSha,
    mission: args.mission || null,
    relevanceClass: relevance.relevanceClass(ranked, relevance.RELEVANCE_THRESHOLDS),
    activePhenotypes: phenotypes.active,
    phenotypeFocus: phenotypes.focus,
    externalResearch,
    summary: {
      ...summary,
      openFindings: ranked.length,
      deadEnds: deadEndRows.length
    },
    findings: findingRows,
    deadEnds: deadEndRows,
    knownDeadEnds: deadEndRows,
    tests,
    relevantTests: tests,
    relevantArchitectureRefs: refs,
    relevantMissionFiles: missionFiles,
    recentRegressions: regressionFindings(ranked),
    unresolvedContradictions: contradictionFindings(ranked),
    staleSections,
    recommendedInspectionTargets: inspectionTargets(findingRows, [...missionFiles, ...refs]),
    attention,
    stalenessWarnings: stalenessWarnings(territory, ranked.map((r) => r.finding)),
    generatedAt: new Date().toISOString()
  };
}

async function researchSection(db, territory) {
  const episodes = await require('../research/researchStore').list(db, territory.id);
  return episodes.filter(row => row.head_sha === territory.headSha && row.result?.findingId)
    .slice(0, 5).map(row => ({ researchId: row.id, question: row.question, status: row.status,
      findingId: row.result.findingId, sources: row.result.sources,
      authority: 'observational', mayPromote: false }));
}

function inspectionTargets(findings, refs) {
  const targets = [...findings.map((finding) => finding.scope && finding.scope.value), ...refs.map((ref) => ref.path)];
  return [...new Set(targets.filter((target) => typeof target === 'string' && target.length > 0))].slice(0, 20);
}

/**
 * Contribution des phénotypes actifs au brief : le daemon n'envoie
 * jamais "tout ce qu'il sait", seulement l'orientation écologique
 * (quels organes ont modulé l'attention) + provenance.
 */
async function activePhenotypeSection(db, territoryId) {
  try {
    const active = await phenotypeService.getActivePhenotypes(db, { territoryId });
    const focus = (active || []).map((family) => {
      const described = phenotypeService.describePhenotype(family);
      return { family, memory: described.memory, organs: described.organs };
    });
    return { active: active || [], focus };
  } catch (_) {
    return { active: [], focus: [] };
  }
}

function toReadySignal(brief) {
  return {
    semanticType: 'TERRITORY_BRIEF_READY',
    briefId: brief.briefId,
    territoryId: brief.territoryId,
    headSha: brief.headSha,
    relevanceClass: brief.relevanceClass
  };
}

async function getBrief(db, query) {
  if (!db || !query || !query.briefId) return { found: false };
  await migrateDaemonHandoffs(db);
  const row = await db.get('SELECT * FROM daemon_handoffs WHERE id = ?', query.briefId);
  if (!row) return { found: false };
  return { found: true, brief: JSON.parse(row.brief_json || '{}'), status: row.status };
}

module.exports = { compileBrief, getBrief, toReadySignal };
