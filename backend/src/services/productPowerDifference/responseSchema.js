'use strict';

const contract = require('./contract');
const field = '"(?:A|B|C|D|E|N)"\\s*:\\s*-?[0-9]{1,16}';
const statementPattern = `^\\s*\\{\\s*${field}(?:\\s*,\\s*${field}){5}\\s*\\}\\s*$`;

function bind(format, method) {
  if (method?.evaluator?.domain !== contract.DOMAIN) return format;
  const result = JSON.parse(JSON.stringify(format));
  const claims = result.schema.properties.claims;
  claims.maxItems = 1;
  claims.items.properties.statement.pattern = statementPattern;
  delete result.schema.properties.artifactText;
  boundObjects(result.schema);
  return result;
}

function boundObjects(value) {
  if (!value || typeof value !== 'object') return;
  if (value.type === 'object' && value.properties) value.additionalProperties = false;
  for (const child of Object.values(value)) boundObjects(child);
}

module.exports = { bind };
