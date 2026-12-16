'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const sqlite = require('../src/db/sqliteDriver');
const contract = require('../src/services/experimentalBudgetContract');

function parse(mission) {
  try {
    return { scope: contract.validateScope(JSON.parse(mission.modelBudgetScopeJson || 'null')),
      budget: contract.validateBudget(JSON.parse(mission.executionBudgetJson || '{}')) };
  } catch (error) {
    contract.fail(`Invalid experimental mission: ${error.message}`);
  }
}

function requested(mission) {
  try {
    return contract.enabled(JSON.parse(mission.executionBudgetJson || '{}'))
      || contract.enabled(JSON.parse(mission.modelBudgetScopeJson || 'null'));
  } catch (_) { return false; }
}

async function open(mission) {
  const parsed = parse(mission);
  const filename = process.env.GENOS_DB_PATH;
  if (!filename || !path.isAbsolute(filename)) contract.fail('Absolute experimental database required.');
  if (!(await fs.stat(filename)).isFile()) contract.fail('Experimental database must exist.');
  const db = await sqlite.open({ filename, driver: sqlite.Database, mode: sqlite.OPEN_READWRITE });
  try {
    await db.exec('PRAGMA busy_timeout = 30000');
    await require('../src/services/experimentalBudgetAuthority').authorize(db, { mission, ...parsed });
    return { db, ...parsed };
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function validate(mission) {
  const route = await open(mission);
  try {
    const status = await require('../src/services/experimentalBudgetStore').status(route.db, route.scope.id);
    if (status.haltedReason || status.expired) contract.fail('Experimental collective is halted or expired.');
  } finally { await route.db.close(); }
}

module.exports = { requested, open, validate };
