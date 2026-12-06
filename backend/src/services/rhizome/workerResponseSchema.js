'use strict';

const text = { type: 'string', minLength: 1, maxLength: 512 };
const texts = { type: 'array', maxItems: 5, items: text };

function object(properties, required) {
  return { type: 'object', properties, required, additionalProperties: false };
}

function bind(format, method) {
  if (method?.parameters?.reportProfile !== 'rhizome') return format;
  const result = structuredClone(format);
  const capability = object({ id: text, label: text, inputs: texts, outputs: texts,
    dependsOn: texts, reason: text }, ['id', 'label', 'inputs', 'outputs']);
  const arrays = { type: 'array', maxItems: 5, items: capability };
  const fields = { answer: text, capabilities: { ...arrays, minItems: 1 },
    unknownDependencies: arrays,
    interfaces: { type: 'array', maxItems: 8, items: object({ from: text, to: text,
      relation: { enum: ['DEPENDS_ON', 'VERIFIES', 'PROVIDES_INPUT', 'BRIDGES'] } }, ['from', 'to', 'relation']) },
    assumptions: texts, evidence: format.schema.properties.claims.items.properties.evidence };
  Object.assign(result.schema.properties, fields);
  result.schema.required = [...new Set([...result.schema.required, ...Object.keys(fields)])];
  return result;
}

module.exports = { bind };
