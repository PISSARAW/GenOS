'use strict';

const assert = require('node:assert/strict');
const { validateToolArguments } = require('../src/services/mcpArgumentValidation');

assert.equal(validateToolArguments('genos_diagnose', { task: 'Diagnose the creative worker',
  error: 'independent native oracle required', hypotheses: [{ statement: 'The completion lacks its native reference.' }] }), null);
assert.equal(validateToolArguments('genos_record_decision', { agentId: 'codex-agent',
  title: 'Preserve the evidence gates', decision: 'Prepare independent verification before completion.',
  evidence: ['test://supervised-worker-oracle'] }), null);
assert.ok(validateToolArguments('genos_record_decision', { agentId: 'invalid agent id',
  title: 'A title', decision: 'A decision', evidence: ['test://source'] }));
console.log('Development prose accepts whitespace while agent identifiers remain constrained.');
