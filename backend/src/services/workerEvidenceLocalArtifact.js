'use strict';

const workerKinds = require('./agents/workerKindService');
const { inspectWorkerArtifact } = require('./agents/workerArtifactContract');
const { diagnosticMatrixIsValid } = require('./agents/diagnosticMatrixContract');

const MAX_MODEL_OUTPUT_CHARS = 8192;
const MAX_FAILURE_EXCERPT_CHARS = 2048;

function attachFullText(evidenceReport, result) {
  if (!evidenceReport || typeof evidenceReport !== 'object') return;
  const text = result && typeof result.text === 'string' ? result.text : '';
  if (text) {
    evidenceReport.fullText = text.slice(0, MAX_MODEL_OUTPUT_CHARS);
    evidenceReport.fullTextTruncated = text.length > MAX_MODEL_OUTPUT_CHARS;
  }
}

function outputExcerpt(report) {
  const text = String(report?.fullText || '');
  return text.slice(0, MAX_FAILURE_EXCERPT_CHARS);
}

function attachWorkerArtifact(evidenceReport, context) {
  if (!evidenceReport || typeof evidenceReport !== 'object') return;
  const mission = context.mission || {};
  assertBoundaryArtifact(evidenceReport, context);
  const provenance = artifactProvenance(mission, context, evidenceReport);
  require('./workerTeamContract').assertReport({ ...mission,
    allowedEvidenceRefs: provenance.allowedEvidenceRefs }, responseForValidation(evidenceReport, context));
  const kind = workerKinds.resolveWorkerKind(mission.workerKind, mission.role);
  const source = context.codeWorker ? evidenceReport : originalReply(context, evidenceReport);
  const inspected = inspectWorkerArtifact(kind, source, provenance);
  if (context.codeWorker !== true && requiresDiagnosticMatrix(mission)
    && !diagnosticMatrixIsValid(inspected.artifact?.content)) {
    inspected.issues.push('diagnosticMatrix.invalid');
    inspected.artifact = null;
  }
  evidenceReport.workerArtifact = inspected.artifact;
  if (!inspected.artifact) throw invalidArtifactError(kind, inspected.issues, evidenceReport);
  evidenceReport.claims = inspected.artifact.content.claims || evidenceReport.claims;
  assertEquationCandidate(evidenceReport, mission);
}

function responseForValidation(report, context) {
  if (context.mission?.methodContract?.evaluator?.domain !== 'product_power_difference') return report;
  try { return JSON.parse(context.result.text); }
  catch (error) { throw invalidArtifactError(context.mission.workerKind,
    [`equation.response.must_be_one_json_object:${error.message}`], report); }
}

function assertEquationCandidate(report, mission) {
  const contract = require('./productPowerDifference/contract');
  if (mission.methodContract?.evaluator?.domain !== contract.DOMAIN) return;
  try { contract.parse(report); }
  catch (error) {
    throw invalidArtifactError(mission.workerKind, [
      `equation.candidate.invalid:${error.message}; return exactly one claim with a JSON-encoded integer object A,B,C,D,E,N`
    ], report);
  }
}

function assertBoundaryArtifact(report, context) {
  if (!require('./codeBoundaryContract').read(context.mission)) return;
  const fail = () => Object.assign(new Error('Boundary witness requires its actual host code execution.'), { code: 'Q7_BOUNDARY_WITNESS_UNTRUSTED' });
  if (!context.codeWorker) throw fail();
  const proof = require('./codeBoundaryEvidence').admit(context.mission, context.proposal);
  const digest = require('./trinityProvenanceValues').digest;
  if (digest(report.boundaryEvidence) !== digest(proof)) throw fail();
  if (context.executionRun && proof.scope.executionRunId !== context.executionRun.id) throw fail();
}

function requiresDiagnosticMatrix(mission) {
  return /artifact=diagnostic_matrix/i.test(mission.prompt || '');
}

function rawReply(report) { return report.fullText || report; }

function originalReply(context, report) {
  const text = context.result?.text;
  return require('./agents/daemonObservationContract').project(
    typeof text === 'string' && text ? text : rawReply(report), context.mission?.workerContract);
}

function trustedCodeEvidenceRefs(report, codeWorker, proposal) {
  if (!codeWorker) return [];
  return require('./workerCodeEvidenceReferences').references(proposal);
}

function extractExecutedTests(context, mission) {
  const tests = context.proposal?.tests || mission.executedTests;
  if (!Array.isArray(tests)) return [];
  return tests.filter((t) => t && t.exitCode === 0);
}

function resolveAllowedRefs(mission, context, report) {
  const custom = mission.allowedEvidenceRefs || mission.evidenceRefs || [];
  const trusted = trustedCodeEvidenceRefs(report, context.codeWorker, context.proposal);
  return [...new Set(['mission', ...custom, ...trusted])];
}

function verificationProvenance(mission, context) {
  return {
    codeVerificationContract: mission.codeVerificationContract || null,
    codeVerification: mission.codeVerification || null,
    writtenFileHashes: mission.writtenFileHashes || context.writtenFileHashes || null
  };
}

function artifactProvenance(mission, context, evidenceReport) {
  const executedTests = extractExecutedTests(context, mission);
  const allowedEvidenceRefs = resolveAllowedRefs(mission, context, evidenceReport);
  const readFileHashes = mission.readOnlyWorkspaceEvidence === true ? (mission.readFileHashes || {}) : {};
  return {
    source: 'worker-inprocess-local', model: mission.localModel || 'local-model',
    workspaceRoot: mission.workspaceRoot || '', agentName: context.agentName || '',
    methodContract: mission.methodContract || null,
    ...verificationProvenance(mission, context),
    readFileHashes, executedTests, allowedEvidenceRefs
  };
}

function invalidArtifactError(kind, issues, report) {
  const expected = workerKinds.kindDefinition(kind).artifact;
  const diagnostic = { expected, issues, outputExcerpt: outputExcerpt(report) };
  return Object.assign(new Error(`Local model artifact rejected for '${expected}': ${issues.join(', ') || 'unknown validation error'}.`), {
    code: 'INVALID_WORKER_ARTIFACT', workerArtifactDiagnostics: diagnostic
  });
}

module.exports = { attachFullText, attachWorkerArtifact };
