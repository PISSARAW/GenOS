'use strict';
process.env.GENOS_DISABLE_DOTENV = '1';
process.env.GENOS_GVX_LEDGER_HMAC_SECRET = 'approval-lifecycle-fixture-only';
const assert = require('node:assert/strict');
const { openDatabase } = require('./helpers/biologyDatabase');
const { workerSchema, addWorker, completion } = require('./helpers/biologicalWorkerFixture');
const execution = require('../src/services/strategyExecutionService');
const store = require('../src/services/biologicalWorkerStore');
const biology = require('../src/services/biologicalWorkerReceiptService');

function lifecycle(runId, eventType) {
  return { id: `${eventType}-${runId}`, eventType, timestamp: new Date().toISOString(),
    payload: { executionRunId: runId } };
}

async function main() {
  const db = openDatabase();
  try {
    await workerSchema(db);
    const contractRecord = await addWorker(db, { promotion: { require_human_approval: true } });
    const run = await execution.createExecutionRun(db, { agentId: 'worker', contractRecord });
    const completed = await execution.recordExecutionEvent(db, 'worker', completion(run.id));
    assert.equal(completed.run.status, 'awaiting_approval');
    assert.equal(await store.receipt(db, run.id), null);
    const waiting = lifecycle(run.id, 'AGENT_AWAITING_APPROVAL');
    const pending = await execution.recordExecutionEvent(db, 'worker', waiting);
    assert.equal(pending.run.status, 'awaiting_approval');
    assert.equal(await store.receipt(db, run.id), null, 'waiting cannot create a final success receipt');
    assert.equal((await biology.missionEvidence(db, 'worker-mission')).satisfied, false);
    const repeated = await execution.recordExecutionEvent(db, 'worker', waiting);
    assert.equal(repeated.duplicate, true);
    assert.equal(repeated.run.metrics.tokens, 3, 'approval bookkeeping cannot recharge model work');
    const count = (await store.observations(db, run.id)).length;
    const noIdentity = { ...waiting, id: 'without-run-id', payload: {} };
    assert.equal(await execution.recordExecutionEvent(db, 'worker', noIdentity), null);
    assert.equal((await store.observations(db, run.id)).length, count);
    await assert.rejects(execution.recordExecutionEvent(db, 'worker', lifecycle(run.id, 'AGENT_STEP')),
      { code: 'BIOLOGICAL_WORKER_OBSERVATION_UNAPPLIED' });
    await addWorker(db, { agentId: 'another-worker' });
    await assert.rejects(execution.recordExecutionEvent(db, 'another-worker', waiting),
      { code: 'BIOLOGICAL_WORKER_RUN_OWNER_MISMATCH' });
    const stopped = await execution.recordExecutionEvent(db, 'worker', lifecycle(run.id, 'AGENT_HALTED'));
    assert.equal(stopped.run.status, 'blocked', 'an explicit halt while waiting remains observable');
    assert.equal(stopped.biologicalReceipt.result.completed, false);
    assert.equal(stopped.biologicalReceipt.result.verified, false);
  } finally { await db.close(); }
  console.log('Approval wait survives lifecycle events, remains non-promotable and can be halted.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
