'use strict';

const { createHash } = require('node:crypto');
const kinds = require('./workerKindService');
const executors = require('./workerExecutorRegistry');
const { workerPolicy } = require('./workerPolicyService');
const { workerResources } = require('./workerResourcePolicy');
const { REQUIRED_FIELDS } = require('./workerArtifactInstructions');
const phenotypeRegistry = require('./phenotypeRegistryService');

const prerequisites = Object.freeze({
  specialist: ['explicit specialtyNiche'],
  symbiotic_worker: ['hostContractId', 'explicit hostCapabilities'],
  recovery_worker: ['restore_checkpoint requires a matching recoveryLease']
});

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function enabledNames(profile) {
  return Object.keys(profile || {}).filter(key => profile[key] === true);
}

function phenotypeFor(definition) {
  const phenotype = phenotypeRegistry.getPhenotype(definition.authorityPhenotype);
  return { id: phenotype.id, description: phenotype.description,
    cognition: phenotype.cognitionLevel, persistence: phenotype.persistence,
    adaptation: phenotype.adaptationLevel, memory: enabledNames(phenotype.memoryProfile),
    communication: enabledNames(phenotype.communicationProfile),
    authorityDefaults: kinds.workerAuthorityContract(definition.kind,
      kinds.applyAuthorityOverrides(definition.kind, phenotype.authorityProfile), {}) };
}

function typeEntry(kind, requestedTokens) {
  const definition = kinds.kindDefinition(kind);
  const methods = executors.executorCatalog().find(entry => entry.kind === kind).methods;
  const nativeOnly = executors.ALWAYS_NATIVE.has(kind);
  const dna = { family: definition.family, phenotype: phenotypeFor(definition),
    rule: kinds.promptRule(kind), capabilities: kinds.KIND_CAPABILITIES[kind],
    policy: workerPolicy(kind) };
  return { kind, typeDna: dna, typeDnaHash: digest(dna),
    incarnationGenome: 'Selected per mission; no individual genome or fitness is asserted by this type catalog.',
    nativeOnly, nativeMethods: methods.map(methodId => ({ methodId,
      requiredCapabilities: kinds.METHOD_CAPABILITIES[methodId] || [],
      availability: 'registered; native inputs and environment still require validation' })),
    prerequisites: [...(prerequisites[kind] || []), ...(nativeOnly ? ['registered native methodContract with valid parameters'] : [])],
    resources: { default: workerResources(kind),
      requested: workerResources(kind, { workerTokenLimit: requestedTokens }) },
    evidence: { artifact: definition.artifact, requiredFields: REQUIRED_FIELDS[definition.artifact],
      kindSpecificFields: 'The full native evidence contract is supplied at incarnation.' },
    authority: { directSpawn: false, directTopology: false, catalogGrantsTools: false },
    historicalPerformance: null };
}

function build(options = {}) {
  const requestedTokens = options.requestedTokens ?? 32768;
  if (!Number.isSafeInteger(requestedTokens) || requestedTokens <= 0) throw new Error('Invalid catalog token allocation.');
  const workers = require('../workerAssignmentContract').DELEGABLE_KINDS.map(kind => typeEntry(kind, requestedTokens));
  const content = { schema: 'genos.worker-type-catalog/v1', requestedTokens,
    source: ['workerKindService', 'workerPolicyService', 'workerResourcePolicy',
      'phenotypeRegistryService', 'workerExecutorRegistry', 'workerArtifactInstructions'],
    semantics: 'Native type DNA and declared capabilities, not proof of task competence or an individual incarnation genome.',
    workers };
  return { ...content, hash: digest(content) };
}

module.exports = { build };
