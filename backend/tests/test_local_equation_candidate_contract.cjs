'use strict';

const assert = require('node:assert/strict');
const artifact = require('../src/services/workerEvidenceLocalArtifact');
const candidate = { A: 7, B: 11, C: 3, D: 3, E: 5, N: 99 };

function inspect(statements) {
  const claims = statements.map(statement => ({ statement, evidence: ['mission'] }));
  const specialtyAssessment = { niche: 'arithmetic', inScope: true, evidence: ['mission'] };
  const report = { outcome: 'success', claims, specialtyAssessment, uncertainties: [],
    workerArtifact: { type: 'dossier', content: { claims, specialtyAssessment }, provenance: { sourceRefs: ['mission'] } } };
  artifact.attachWorkerArtifact(report, { mission: { workerKind: 'specialist',
    methodContract: { version: 1, methodId: 'prompt_defined', evaluator: { domain: 'product_power_difference', version: 1 } } },
    result: { text: JSON.stringify(report) } });
  return report;
}

const encoded = JSON.stringify(candidate);
const generated = require('../src/services/productPowerDifference/responseSchema').bind(
  require('../src/services/agents/workerArtifactResponseSchema').workerArtifactResponseFormat('specialist'),
  { evaluator: { domain: 'product_power_difference' } });
assert.equal(generated.schema.properties.claims.maxItems, 1);
assert.equal(generated.schema.additionalProperties, false);
assert.equal(generated.schema.properties.artifactText, undefined);
const pattern = new RegExp(generated.schema.properties.claims.items.properties.statement.pattern);
assert.equal(pattern.test(encoded), true);
assert.equal(pattern.test(JSON.stringify({ N: 248, E: 5, D: 3, C: 3, B: 11, A: 7 })), true);
assert.equal(pattern.test(encoded + '","evidence":[]'), false);
const branch = require('../src/services/rhizome/workerResponseSchema').bind(generated,
  { parameters: { reportProfile: 'rhizome' } });
assert.ok(branch.schema.required.includes('unknownDependencies'));
assert.equal(branch.schema.properties.capabilities.minItems, 1);
assert.equal(generated.schema.properties.capabilities, undefined, 'Generation profiles do not mutate shared formats.');
assert.throws(() => inspect([encoded, '99 is correct']), { code: 'INVALID_WORKER_ARTIFACT' });
assert.throws(() => inspect([encoded + '","evidence":["mission"]}']), { code: 'INVALID_WORKER_ARTIFACT' });
assert.deepEqual(inspect([encoded]).claims, [{ statement: encoded, evidence: ['mission'] }]);
const wrong = JSON.stringify({ ...candidate, N: 248 });
assert.equal(inspect([wrong]).claims[0].statement, wrong, 'Shape admission never changes or verifies the model answer.');
console.log('Malformed sealed equation candidates enter artifact repair; well-shaped answers remain unchanged for the independent oracle: PASS');
