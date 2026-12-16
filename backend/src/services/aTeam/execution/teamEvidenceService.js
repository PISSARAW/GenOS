'use strict';

const { latestReport } = require('../../trinityComparativeBarrier');
const { artifactPayload, reportIsUsable, usableEvidenceReferences } = require('../../aTeamHandoffEvidenceService');
const { validateArtifact } = require('../variants/variantExecutionService');

function validateMemberEvidence(member, dossier) {
  const report = latestReport(dossier);
  const required = member.requiredArtifacts?.length ? member.requiredArtifacts : member.outputs;
  if (!reportIsUsable(report, required || [])) return rejected('evidence_or_artifact_missing');
  const quality = qualityRejection(member, dossier, report);
  if (quality) return quality;
  const invalid = invalidReport(member, report);
  if (invalid) return invalid;
  const refs = usableEvidenceReferences(report);
  const missing = missingCriteria(member.acceptanceCriteria || [], report.acceptanceEvaluations, refs);
  if (missing.length) return rejected('acceptance_criteria_unverified', missing, createRepairObligation(member, missing));
  return { promoted: true, report, evidenceRefs: refs, reason: null };
}

function qualityRejection(member, dossier, report) {
  const gate = require('../../qualityElevation/workerQualityContractEnforcer');
  const worker = { ...member, agentId: member.workerId || member.agentId };
  try {
    if (!gate.qualityContractOf(member)) return null;
    const scoped = require('../../qualityElevation/qualityValidationScope').workerScope(worker, dossier, report);
    gate.enforceQualityContract(scoped, report, report.workerArtifact);
    return null;
  } catch (error) { return rejected('quality_elevation_unverified', [error.code || 'GQEL_RECEIPT_INVALID']); }
}

function invalidReport(member, report) {
  const tests = Array.isArray(report.tests) ? report.tests : [];
  if (tests.some((test) => test.passed !== true)) return rejected('test_not_passed');
  const payload = artifactPayload(report) ?? report;
  const errors = member.outputSchema ? validateArtifact(payload, member.outputSchema) : [];
  return errors.length ? rejected('output_schema_invalid', errors) : null;
}

function missingCriteria(criteria, evaluations, refs) {
  const observed = Array.isArray(evaluations) ? evaluations : [];
  const available = new Set(refs);
  return criteria.filter((criterion) => !observed.some((item) =>
    (item.criterion === criterion || item.criterionId === criterion)
    && item.passed === true && Array.isArray(item.evidenceRefs)
    && item.evidenceRefs.length > 0 && item.evidenceRefs.every((ref) => available.has(ref))));
}

function missingMissionCriteria(criteria, verdicts) {
  const verified = [...verdicts.values()].filter((verdict) => verdict.promoted);
  return criteria.filter((criterion) => !globallyVerified(criterion, verified)
    && !locallyVerifiedByTeam(criterion, verified));
}

function globallyVerified(criterion, verdicts) {
  return verdicts.some((verdict) => backedEvaluation(verdict, criterion, 'passed'));
}

function locallyVerifiedByTeam(criterion, verdicts) {
  return verdicts.length > 0
    && verdicts.every((verdict) => backedEvaluation(verdict, criterion, 'localPassed'));
}

function backedEvaluation(verdict, criterion, resultField) {
  const available = new Set(verdict.evidenceRefs || []);
  const evaluations = verdict.report?.acceptanceEvaluations || [];
  return evaluations.some((item) => (item.criterion === criterion || item.criterionId === criterion)
    && item[resultField] === true && Array.isArray(item.evidenceRefs)
    && item.evidenceRefs.length > 0 && item.evidenceRefs.every((ref) => available.has(ref)));
}

function rejected(reason, details = [], repairObligation = null) {
  const result = { promoted: false, report: null, evidenceRefs: [], reason, details };
  if (repairObligation) result.repairObligation = repairObligation;
  return result;
}

function createRepairObligation(member, missing, reason = 'acceptance_criteria_unverified') {
  return {
    memberId: member.memberId || member.workerId,
    reason,
    unverifiedCriteria: [...missing],
    suggestedAction: `Repair output to satisfy criteria: ${missing.join(', ')}`,
    status: 'pending_repair',
    createdAt: new Date().toISOString()
  };
}

function runtimeCoverage(input) {
  const requirements = input.run.requiredCapabilities;
  const members = input.plan.members;
  const verified = members.filter((member) => input.verdicts.get(member.workerId)?.promoted === true);
  const required = requirements.map((item) => String(item.capability || item.name));
  const staffed = new Set(members.flatMap((member) => member.capabilities || []));
  const proven = new Set(verified.flatMap((member) => member.capabilities || []));
  const assigned = input.graph.nodes.filter((node) => members.some((member) => member.memberId === node.memberId && member.workerId));
  const source = 'persisted_work_graph_and_worker_evidence';
  const dimensions = {
    missionCoverage: metric(required.filter((name) => staffed.has(name)).length, required.length, source),
    staffedCoverage: metric(assigned.length, input.graph.nodes.length, source),
    runtimeToolCoverage: metric(members.filter((member) => input.statuses.get(member.workerId) === 'completed').length, members.length, source),
    verifiedCoverage: metric(required.filter((name) => proven.has(name)).length, required.length, source)
  };
  const values = Object.values(dimensions).map((value) => value.ratio);
  return { ...dimensions, ratio: values.includes(null) ? null : values.reduce((product, ratio) => product * ratio, 1),
    covered: required.filter((name) => proven.has(name)), uncovered: required.filter((name) => !proven.has(name)) };
}

function metric(numerator, denominator, source) {
  return { numerator, denominator, ratio: denominator > 0 ? numerator / denominator : null, source };
}

function teamReportFields(member, successCriteria) {
  const evidenceRefs = ['<same source-ref used in claims.evidence>'];
  const fields = { acceptanceEvaluations: successCriteria.map((criterion) => ({
    criterion, passed: true, evidenceRefs
  })) };
  const handoffs = member.handoffContext || [];
  if (handoffs.length) {
    fields.integrationConstraints = ['<one concrete constraint for consuming the upstream artifact>'];
    fields.handoffEvaluations = handoffs.map(({ handoffId, digest, version }) => ({
      handoffId, digest, version, passed: true, evidenceRefs
    }));
  }
  return fields;
}

function executionMission(member, successCriteria = []) {
  const contract = { inputArtifacts: member.inputArtifacts || [], outputs: member.outputs || [],
    requiredArtifacts: member.requiredArtifacts || [], outputSchema: member.outputSchema || null,
    acceptanceCriteria: member.acceptanceCriteria || [], missionCriteria: successCriteria };
  return (member.mission || '') + '\n\nTEAM EXECUTION CONTRACT\n' + JSON.stringify(contract)
    + '\nReturn an evidence report with outcome, output, artifacts, tests, integrationConstraints, acceptanceEvaluations and handoffEvaluations. For each received handoff, evaluate its exact handoffId, digest and version, with passed and evidenceRefs. Each evaluated criterion must name its criterion, passed result and evidenceRefs from actual observations. Leave untested criteria unresolved; a dispatch or a policy is not proof of success.'
    + '\nThe tests array records checks actually executed by this worker. Every listed test must pass for member promotion; a failed or unresolved listed test blocks downstream work. Describe unexecuted native gates, artistic assessments and future checks in uncertainties instead of inserting placeholder tests with passed=null. Never omit an executed failing test or change its result to obtain promotion.'
    + '\nHandoff identity and digest are issued and bound to the producer artifact by the trusted runtime; do not recalculate or guess the digest. Inspect the delivered artifact, verify any git:<sha> input against the current workspace HEAD, and run the relevant acceptance checks. Set the exact supplied handoff evaluation to passed=true only when those observations support consuming that artifact; unresolved digest calculation alone is not a reason to leave passed null.'
    + '\nFor missionCriteria, copy each evaluated criterion string exactly as written in TEAM EXECUTION CONTRACT into acceptanceEvaluations. Do not translate, summarize or paraphrase it.'
    + '\nAdd these exact root fields to the base worker JSON contract (replace angle-bracket placeholders with real evidence): ' + JSON.stringify(teamReportFields(member, successCriteria))
    + '\nWhen you can prove only your own contribution to a collective mission criterion, keep passed unresolved and set localPassed=true with evidenceRefs that prove your contribution. Never set localPassed from another worker identity. The orchestrator validates the collective criterion only when every promoted worker provides a backed localPassed=true evaluation.'
    + '\nEvery evidenceRefs value in acceptanceEvaluations must also appear in claims[].evidence or in the evidenceRefs of a passed test. The validator rejects evaluation references that the report does not independently back.';
}

module.exports = { validateMemberEvidence, runtimeCoverage, missingCriteria, missingMissionCriteria, executionMission, createRepairObligation };
