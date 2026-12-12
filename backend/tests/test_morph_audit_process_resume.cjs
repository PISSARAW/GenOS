'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { fork } = require('node:child_process');
const fixture = require('./helpers/morphAuditRecovery.cjs');

async function main() {
  const ctx = await fixture.create();
  try {
    const id = ctx.run.members[1].workerId;
    await require('../src/db').closeDatabase();
    const child = fork(path.join(__dirname, 'helpers/morphAuditRecoveryChild.cjs'), [],
      { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true });
    const response = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('message', resolve);
      child.send({ filename: ctx.filename, teamRunId: ctx.run.teamRunId, runnerToken: ctx.runnerToken });
    });
    assert.equal(response.error, undefined, response.error);
    assert.deepEqual(response, { status: 'COMMITTED', workerId: id, commits: 1, snapshots: 1 });
    await new Promise(resolve => child.exitCode !== null ? resolve() : child.once('exit', resolve));
    console.log('11.08: a fresh OS process resumes the durable native A-Team commit exactly once. Source model fixtures, no Codex preemption claim.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
