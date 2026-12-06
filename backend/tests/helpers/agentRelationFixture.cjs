'use strict';

const crypto = require('node:crypto');
const database = require('../../src/db');
const relations = require('../../src/services/crossAgentRelationalService');
const { digest } = require('../../src/services/biologicalIntegrity');

const scope = { organizationId: 'relation-fix-org', projectId: 'relation-fix-project' };
const ids = ['a', 'b', 'c', 'grand', 'parent', 'young', 'evaluator'];

async function create(filename = ':memory:') {
  process.env.GENOS_ADMIN_PASSWORD ||= 'relations-regression-only';
  const db = await database.getDatabase(filename);
  await db.run("INSERT INTO organizations(id,name) VALUES (?,'Relations')", scope.organizationId);
  await db.run("INSERT INTO projects(id,organization_id,name) VALUES (?,?,'Relations')",
    scope.projectId, scope.organizationId);
  await db.run("INSERT INTO workspaces(id,name,path,organization_id,project_id) VALUES ('relations','Relations','fixture',?,?)",
    scope.organizationId, scope.projectId);
  for (const [index, id] of ids.entries()) {
    await db.run(`INSERT INTO agents(id,name,role,status,execution_mode,workspace_id,metadata_json)
      VALUES (?,?,'worker','idle','worker','relations',?)`,
    id, id, JSON.stringify({ socialPosition: { x: index * 10, y: 0 } }));
  }
  return { db, scope, close,
    edge: input => relations.createRelation({ db, ...scope, ...input }) };
}

async function close() {
  const { registryBindings } = require('../../src/services/mcpBioTools/registryBindings');
  for (const binding of registryBindings()) await binding.mod[binding.liveKey].flushPersistence?.();
  await database.closeDatabase();
}

function signedResult(input) {
  process.env.GENOS_EPISTEMIC_RECEIPT_SECRET ||= crypto.randomBytes(32).toString('hex');
  const payload = {
    kind: 'social_relation_outcome', organizationId: input.organizationId,
    projectId: input.projectId, relationId: input.relationId,
    sourceAgentId: input.sourceAgentId, targetAgentId: input.targetAgentId,
    domain: input.domain, evaluationRunId: input.id, score: input.score,
    eventId: input.eventId || input.id, sourceRoot: input.sourceRoot || digest({ event: input.id }),
    evaluatorId: input.evaluatorId || 'evaluator'
  };
  const receipt = require('../../src/services/epistemicVerifierReceiptService').issueReceipt({
    resultId: input.id, evidenceDigest: digest(payload),
    verifierDigest: require('../../src/services/verifierTrustRegistry').resolveVerifierDigest({ type: 'test' }),
    status: input.score === 1 ? 'verified' : 'refuted', independent: true,
    executionEvidence: [payload]
  });
  return { verified: true, oracleRef: receipt.nonce, receipt };
}

async function evaluation(db, input) {
  const result = input.result || signedResult({ ...scope, sourceAgentId: 'a',
    targetAgentId: 'b', relationId: 'candidate', domain: 'code', score: 1, ...input });
  await db.run(`INSERT INTO evaluation_runs
    (id,benchmark,model_version,prompt_hash,config_hash,score,result_json,agent_id,organization_id,project_id)
    VALUES (?,?,'regression','prompt','config',?,?,?,?,?)`, input.id,
  `SocialWorld:${input.domain || 'code'}`, input.score ?? 1, JSON.stringify(result),
  input.targetAgentId || 'b', scope.organizationId, scope.projectId);
}

module.exports = { create, close, scope, evaluation, signedResult };
