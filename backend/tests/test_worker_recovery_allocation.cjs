'use strict';

const assert = require('node:assert/strict');
const { workerResources } = require('../src/services/agents/workerResourcePolicy');

assert.equal(workerResources('recovery_worker').maxTokens, 8000);
assert.equal(workerResources('recovery_worker', { workerTokenLimit: 32768 }).maxTokens, 32768);
assert.equal(workerResources('recovery_worker', { workerTokenLimit: 100000 }).maxTokens, 32768);
assert.equal(workerResources('recovery_worker', { workerTokenLimit: 32768,
  methodContract: { methodId: 'restore_checkpoint' } }).maxTokens, 0);
console.log('Recovery keeps its default and native zero-token route while allowing an explicit bounded Codex allocation: PASS');
