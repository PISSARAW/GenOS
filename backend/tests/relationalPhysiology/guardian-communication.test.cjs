'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('../../src/services/relationalPhysiology');
const { input, relation, NOW } = require('./helpers.cjs');

test('communication enforces an admitted guardian rule and the exact reciprocal dependent edge', () => {
  const value = input('communicate');
  const guardian = relation('guardian', ['C', 'A']);
  const dependent = relation('dependent', ['A', 'C']);
  value.context.relations = [guardian, dependent];
  value.authorization.guardianRules = [{ relationId: guardian.id, dependentRelationId: dependent.id }];
  assert.ok(evaluate(value).reasonCodes.includes('GUARDIAN_APPROVAL_REQUIRED'));
  value.authorization.approvals = [{ signerId: 'C', operationId: 'op-1', validated: true,
    requestHash: value.authorization.requestHash, validUntil: NOW + 1 }];
  assert.equal(evaluate(value).permitted, true);
  dependent.targetId = 'D';
  assert.ok(evaluate(value).reasonCodes.includes('REQUIRED_DEPENDENT_UNAVAILABLE'));
  dependent.targetId = 'C';
  dependent.state = 'revoked';
  assert.ok(evaluate(value).reasonCodes.includes('REQUIRED_DEPENDENT_UNAVAILABLE'));
});

test('a guardian label alone cannot veto communication or overcome its recipient ceiling', () => {
  const value = input('communicate');
  value.context.relations = [relation('guardian', ['C', 'A'])];
  assert.equal(evaluate(value).permitted, true);
  value.authorization.recipientIds = [];
  assert.ok(evaluate(value).reasonCodes.includes('RECIPIENT_NOT_AUTHORIZED'));
});
