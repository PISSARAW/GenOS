'use strict';

const { withTransaction } = require('../../../db');

async function ensure(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS daemon_research_episodes (
    id TEXT PRIMARY KEY, territory_id TEXT NOT NULL, finding_id TEXT NOT NULL,
    head_sha TEXT NOT NULL, question TEXT NOT NULL, status TEXT NOT NULL,
    lease_json TEXT, worker_json TEXT, result_json TEXT, owner TEXT, owner_pid INTEGER, claim_until INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_daemon_research_finding ON daemon_research_episodes(finding_id, head_sha)`);
}

async function get(db, id) {
  await ensure(db);
  const row = await db.get('SELECT * FROM daemon_research_episodes WHERE id = ?', id);
  if (!row) return null;
  const lease = JSON.parse(row.lease_json || 'null');
  if (lease && lease.expiresAt <= Date.now() && ['OPEN', 'RUNNING', 'VERIFY_READY', 'VERIFYING', 'VERIFIED'].includes(row.status)) {
    await db.run("UPDATE daemon_research_episodes SET status = 'EXPIRED', owner = NULL, owner_pid = NULL WHERE id = ? AND status = ?", id, row.status);
    row.status = 'EXPIRED';
  }
  return { ...row, lease, worker: JSON.parse(row.worker_json || 'null'),
    result: JSON.parse(row.result_json || 'null') };
}

async function propose(db, input) {
  await ensure(db);
  await db.run(`INSERT OR IGNORE INTO daemon_research_episodes
    (id, territory_id, finding_id, head_sha, question, status) VALUES (?, ?, ?, ?, ?, 'PROPOSED')`,
  input.id, input.territoryId, input.findingId, input.headSha, input.question);
  return get(db, input.id);
}

async function authorize(db, input) {
  const updated = await db.run(`UPDATE daemon_research_episodes SET lease_json = ?, status = 'OPEN',
    updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'PROPOSED'`, JSON.stringify(input.lease), input.id);
  return updated.changes === 1;
}

async function claim(db, input) {
  return withTransaction(db, async () => {
    const row = await get(db, input.id);
    if (!row?.lease) throw new Error('research-not-authorized');
    if (row.lease.expiresAt <= Date.now()) throw new Error('research-lease-expired');
    if (row.owner_pid && processAlive(row.owner_pid)) throw new Error('research-already-claimed');
    if (['RUNNING', 'VERIFYING'].includes(row.status)) {
      await db.run(`UPDATE daemon_research_episodes SET status = 'UNKNOWN', result_json = ? WHERE id = ?`,
      JSON.stringify({ reason: 'research-outcome-unknown', reservationsRetained: true, mayPromote: false }), input.id);
      return { error: 'research-outcome-unknown' };
    }
    if (!['OPEN', 'VERIFY_READY', 'VERIFIED'].includes(row.status)) throw new Error('research-terminal-or-unknown');
    await db.run(`UPDATE daemon_research_episodes SET status = ?, owner = ?, owner_pid = ?, claim_until = ?,
      updated_at = CURRENT_TIMESTAMP WHERE id = ?`, row.status === 'OPEN' ? 'RUNNING' : row.status,
    input.owner, process.pid, row.lease.expiresAt, input.id);
    return { ...row, owner: input.owner, resumable: row.status !== 'OPEN' };
  });
}

async function checkpoint(db, input) {
  const result = await db.run(`UPDATE daemon_research_episodes SET worker_json = ?, status = 'VERIFY_READY'
    WHERE id = ? AND owner = ? AND status = 'RUNNING'`, JSON.stringify(input.worker), input.id, input.owner);
  if (result.changes !== 1) throw new Error('research-claim-lost');
}

function processAlive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code !== 'ESRCH'; }
}

async function beginVerification(db, input) {
  const result = await db.run("UPDATE daemon_research_episodes SET status = 'VERIFYING' WHERE id = ? AND owner = ? AND status = 'VERIFY_READY'", input.id, input.owner);
  if (result.changes !== 1) throw new Error('research-claim-lost');
}

async function verified(db, input) {
  const result = await db.run(`UPDATE daemon_research_episodes SET status = 'VERIFIED', result_json = ?
    WHERE id = ? AND owner = ? AND status = 'VERIFYING'`, JSON.stringify(input.verification), input.id, input.owner);
  if (result.changes !== 1) throw new Error('research-claim-lost');
}

async function finish(db, input) {
  if (!['EXPIRED', 'UNKNOWN'].includes(input.status)) {
    const row = await db.get('SELECT lease_json FROM daemon_research_episodes WHERE id = ?', input.id);
    if (JSON.parse(row?.lease_json || 'null')?.expiresAt <= Date.now()) throw new Error('research-lease-expired');
  }
  const result = await db.run(`UPDATE daemon_research_episodes SET status = ?, result_json = ?,
    owner = NULL, owner_pid = NULL, claim_until = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND owner = ? AND status IN ('RUNNING', 'VERIFY_READY', 'VERIFYING', 'VERIFIED')`,
  input.status, JSON.stringify(input.result), input.id, input.owner);
  if (result.changes !== 1) throw new Error('research-claim-lost');
}

async function list(db, territoryId) {
  await ensure(db);
  const rows = await db.all('SELECT id FROM daemon_research_episodes WHERE territory_id = ? ORDER BY created_at DESC LIMIT 100', territoryId);
  return Promise.all(rows.map(row => get(db, row.id)));
}

module.exports = { ensure, get, propose, authorize, claim, checkpoint, beginVerification, verified, finish, list };
