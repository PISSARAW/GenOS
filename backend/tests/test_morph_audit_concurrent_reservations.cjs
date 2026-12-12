'use strict';
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const path = require('node:path');
const fixture = require('./helpers/missionProtocolsMorphFixture');

function reserve(filename, id) {
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, 'helpers/morphAuditReservationChild.cjs'), [],
      { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
    let response;
    child.once('error', reject);
    child.once('message', value => { response = value; });
    child.once('exit', code => code === 0 && response ? resolve(response) : reject(Error('Reservation child failed.')));
    child.send({ filename, id });
  });
}
async function main() {
  const ctx = await fixture.create();
  try {
    const results = await Promise.all([reserve(ctx.filename, 'race-a'), reserve(ctx.filename, 'race-b')]);
    assert.equal(results.filter(result => result.granted).length, 1);
    assert.equal(results.find(result => !result.granted).code, 'MODEL_COST_BUDGET_EXCEEDED');
    const row = await ctx.db.get("SELECT SUM(reserved_tokens) AS tokens,COUNT(*) AS n FROM model_budget_reservations WHERE status='active'");
    assert.equal(row.tokens, 80);
    assert.equal(row.n, 1);
    console.log('15.03: two real processes race for 80/100 tokens; SQLite admits exactly one reservation.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
