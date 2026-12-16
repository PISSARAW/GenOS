'use strict';

const { fail } = require('./experimentalBudgetContract');

async function hasScope(db, input) {
  const present = await db.get('SELECT name FROM sqlite_master WHERE type=\'table\' AND name=?', input.table);
  if (!present) return false;
  // Both SQL statements are fixed; no model-supplied SQL identifier is interpolated.
  const sql = input.table === 'mission_model_budget_scopes'
    ? 'SELECT scope_id FROM mission_model_budget_scopes WHERE parent_agent_id=? LIMIT 1'
    : 'SELECT id FROM experimental_model_budget_scopes WHERE parent_id=? LIMIT 1';
  return Boolean(await db.get(sql, input.parentId));
}

async function assertExperimental(db, parentId) {
  if (await hasScope(db, { table: 'mission_model_budget_scopes', parentId })) {
    fail('A monetary parent cannot downgrade its budget to experimental accounting. Use a new collective.');
  }
}

async function monetary(db, input) {
  return require('../db').withTransaction(db, async () => {
    if (await hasScope(db, { table: 'experimental_model_budget_scopes', parentId: input.parentId })) {
      fail('An experimental parent cannot open a separate monetary budget. Use a new collective.');
    }
    return input.invoke();
  });
}

module.exports = { assertExperimental, monetary };
