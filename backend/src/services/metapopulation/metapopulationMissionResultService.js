'use strict';
const { validateSchedulingResult } = require('./schedulingEvidenceValidator');
const migrationService = require('./metapopulationMigrationService');
const topologyEvaluation = require('../topologyMissionEvaluationService');
const workerEvidence = require('../topology/workerResultReader.cjs');

async function read(db, input) {
  const { member, missionId } = input;
  const agent = await db.get('SELECT status FROM agents WHERE id = ?', member.workerId);
  const evidence = await workerEvidence.readEvidence(db, { member, missionId });
  const result = assembleResult({ member, agent, evidence });
  const statistical = await require('../morphogenesis/capabilities/statisticalPromotionGate')
    .evaluateForNode(db, { nodeId: member.riskNodeId || member.workerId, contract: member.statisticalContract });
  return statistical.allowed ? result : { ...result, status: 'unverified', statistical };
}

function assembleResult({ member, agent, evidence }) {
  const report = evidence.receipt?.evidence?.report || null;
  const answer = evidenceAnswer(report);
  const expectedMethod = String(member.mission || '').match(/Assigned method:\s*([^\n.]+)/i)?.[1]?.trim() || '';
  const methodValidated = methodEvidenceMatches(primaryEvidence(report), expectedMethod);
  const structured = structuredReport(report);
  const fixtureId = fixtureIdFrom(member.mission);
  const review = migrationService.reviewContext(member.mission);
  const domainValidation = validateDomainResult({ member, answer, expectedMethod, structured, fixtureId });
  const baselineValidation = validateBaseline({ member, review, expectedMethod, fixtureId });
  const migrationDecisions = validateMigrations({ structured, review, baselineValidation, domainValidation });
  const complete = completedEvidence({ agent, evidence, report, answer, methodValidated, domainValidation });
  const status = complete ? 'completed' : incompleteStatus(agent, evidence);
  return { workerId: member.workerId, role: member.role, status,
    verified: complete, answer: answer || null, evidenceEventId: evidenceEventId(evidence), outcome: report?.outcome || null,
    expectedMethod: expectedMethod || null, methodValidated, domainValidation,
    transferableIdeas: structured.transferableIdeas, migrationDecisions };
}

function validateDomainResult(input) {
  if (input.fixtureId) return topologyEvaluation.evaluateMissionResult({
    topology: 'metapopulation', fixtureId: input.fixtureId,
    submission: input.structured.submission, answer: input.answer, method: input.expectedMethod
  }).evaluation;
  return validateSchedulingResult({ mission: input.member.mission, answer: input.answer, method: input.expectedMethod });
}

function validateBaseline(input) {
  if (input.fixtureId) return topologyEvaluation.evaluateMissionResult({
    topology: 'metapopulation', fixtureId: input.fixtureId,
    submission: input.review.baselineSubmission, answer: input.review.baselineAnswer,
    method: input.expectedMethod
  }).evaluation;
  return validateSchedulingResult({ mission: input.member.mission,
    answer: input.review.baselineAnswer, method: input.expectedMethod });
}

function validateMigrations(input) {
  return migrationService.validateReviewDecisions({
    decisions: input.structured.migrationDecisions, candidates: input.review.candidates,
    baselineValidation: input.baselineValidation, finalValidation: input.domainValidation
  });
}

function fixtureIdFrom(mission) {
  const id = String(mission || '').match(/comparative-level-(\d+)-[\w-]+/i)?.[0];
  return id ? `level-${id.match(/\d+/)[0]}` : null;
}

function structuredReport(report) {
  const content = report?.workerArtifact?.content || {};
  const parsed = parseFirstStructuredAnswer([report?.answer, report?.claims?.[0]?.statement,
    content.claims?.[0]?.statement]) || {};
  return {
    transferableIdeas: firstPresent([report?.transferableIdeas, content.transferableIdeas, parsed.transferableIdeas]) || [],
    migrationDecisions: firstPresent([report?.migrationDecisions, content.migrationDecisions, parsed.migrationDecisions]) || [],
    submission: firstPresent([report?.submission, content.submission, parsed.submission]) || null
  };
}

function parseFirstStructuredAnswer(values) {
  return values.map(parseStructuredAnswer).find(Boolean);
}

function firstPresent(values) {
  return values.find((value) => value !== undefined && value !== null);
}

function parseStructuredAnswer(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value !== 'string') return null;
  const source = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    const parsed = JSON.parse(source);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (_) {
    return null;
  }
}

function normalizeMethodEvidence(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function methodEvidenceMatches(answer, expectedMethod) {
  if (!expectedMethod || expectedMethod === 'prompt_defined') return true;
  const methods = {
    'recherche gloutonne': ['gloutonne', 'greedy', 'lpt'], gloutonne: ['gloutonne', 'greedy', 'lpt'],
    'programmation dynamique': ['programmation dynamique', 'dynamic programming', 'subset-sum'],
    'recherche locale': ['recherche locale', 'local search', 'local search'],
    'recherche evolutionnaire': ['recherche evolutionnaire', 'evolutionary'],
    'raisonnement adversarial': ['raisonnement adversarial', 'adversarial thinking'],
    'verification d’invariants': ['verification d invariants', 'invariant verification', 'vérification d’invariants'],
    'mobile a faible reseau': ['mobile a faible reseau', 'low network mobile'],
    'navigateur desktop': ['navigateur desktop', 'desktop browser'],
    'terminal limite': ['terminal limite', 'limited terminal']
  };
  const source = normalizeMethodEvidence(answer);
  const key = normalizeMethodEvidence(expectedMethod);
  return (methods[key] || [key]).some((method) => source.includes(normalizeMethodEvidence(method)));
}

function evidenceAnswer(report) {
  const content = report?.workerArtifact?.content || {};
  const claims = Array.isArray(content.claims) ? content.claims : Array.isArray(report?.claims) ? report.claims : [];
  const statements = claims.map((claim) => readableAnswer(claim?.statement)).filter(Boolean);
  const observations = content.observations;
  const detail = Array.isArray(observations) ? observations.map((item) =>
    typeof item === 'string' ? readableAnswer(item) : readableAnswer(item?.observation || item?.finding || '')
  ).filter(Boolean).join('\n') : readableAnswer(observations);
  return [statements.join('\n'), detail, readableAnswer(report?.answer)].filter(Boolean).join('\n').trim();
}

function primaryEvidence(report) {
  const content = report?.workerArtifact?.content || {};
  const claims = Array.isArray(content.claims) ? content.claims : Array.isArray(report?.claims) ? report.claims : [];
  return readableAnswer(claims[0]?.statement) || readableAnswer(report?.answer);
}

function readableAnswer(value) {
  if (typeof value !== 'string') return '';
  const candidate = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').replace(/^json\s*/i, '');
  try {
    const parsed = JSON.parse(candidate);
    if (typeof parsed.answer === 'string') return parsed.answer;
    const content = parsed.workerArtifact?.content || parsed;
    if (!Array.isArray(content.claims)) return JSON.stringify(content);
    const claims = Array.isArray(content.claims) ? content.claims : [];
    return claims.map((claim) => readableAnswer(claim?.statement)).filter(Boolean).join('\n');
  } catch (_) {
    return candidate;
  }
}

function completedEvidence({ evidence, report, answer, methodValidated, domainValidation }) {
  return evidence.valid && evidence.receipt?.result?.status === 'completed'
    && evidence.receipt?.result?.verified === true
    && report?.outcome === 'success' && answer.length > 0
    && methodValidated && domainValidation?.valid !== false
    && (!domainValidation?.applicable || domainValidation.valid === true);
}

function incompleteStatus(agent, evidence) {
  if (!evidence.valid) return 'unverified';
  const status = evidence.receipt?.result?.status;
  if (['failed', 'blocked', 'cancelled'].includes(status)) return status;
  return agent?.status === 'completed' ? 'unverified' : agent?.status || 'NO_EVIDENCE';
}

function evidenceEventId(evidence) {
  return evidence.event?.event?.id || evidence.event?.event?.eventId
    || evidence.event?.row?.event_key || null;
}

function reviewPrompt(member, results) {
  return migrationService.reviewPrompt(member, results);
}

module.exports = { read, reviewPrompt };
