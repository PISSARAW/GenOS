'use strict';

const v = require('./validation');
const native = require('./native');

async function insert(db, state) {
  await db.run(`INSERT INTO relation_reviews VALUES(?,?,?,?,?,'')`,
    [...v.scopeValues(state.scope), state.id, state.version, JSON.stringify(state)]);
}
function checkedEvent(row) {
  const event = JSON.parse(row.event_json);
  const state = JSON.parse(row.snapshot_json);
  const { eventHash, ...core } = event;
  if (v.digest(core) !== eventHash || v.digest(state) !== event.stateHash) v.fail('HISTORY_INTEGRITY');
  return { state, event };
}
async function load(db, input) {
  const row = await db.get(`SELECT * FROM relation_reviews WHERE organization_id=? AND project_id=? AND id=?`,
    [...v.scopeValues(input.scope), input.id]);
  if (!row) v.fail('NOT_FOUND', 404);
  const state = JSON.parse(row.state_json);
  const event = await db.get(`SELECT * FROM relation_review_events WHERE organization_id=? AND project_id=? AND review_id=? AND version=?`,
    [...v.scopeValues(input.scope), input.id, row.version]);
  if (!event) v.fail('HISTORY_INTEGRITY');
  const saved = checkedEvent(event);
  if (saved.event.eventHash !== row.head_hash || v.digest(state) !== saved.event.stateHash
    || state.version !== row.version || state.id !== input.id || v.digest(state.scope) !== v.digest(inputScope(input))) v.fail('PROJECTION_INTEGRITY');
  return { state, head: row.head_hash };
}
function inputScope(input) { return { organizationId: input.scope.organizationId, projectId: input.scope.projectId }; }
async function replay(db, input) {
  const event = await db.get(`SELECT * FROM relation_review_events WHERE organization_id=? AND project_id=? AND operation_id=?`,
    [...v.scopeValues(input.scope), input.operationId]);
  if (!event) return null;
  if (event.request_hash !== input.requestHash) v.fail('OPERATION_CONFLICT');
  return { ...checkedEvent(event), replayed: true };
}
async function commit(db, input) {
  const { state, head, operation, details } = input;
  const core = { schema: 'genos.relational-review-event/v1', scope: state.scope, reviewId: state.id,
    version: state.version, action: operation.action, actorId: operation.actor,
    operationId: operation.operationId, requestHash: operation.requestHash, at: Date.now(),
    previousHash: head, stateHash: v.digest(state), details };
  const event = { ...core, eventHash: v.digest(core) };
  await db.run(`INSERT INTO relation_review_events VALUES(?,?,?,?,?,?,?,?)`,
    [...v.scopeValues(state.scope), operation.operationId, state.id, state.version, operation.requestHash,
      JSON.stringify(event), JSON.stringify(state)]);
  const saved = await db.run(`UPDATE relation_reviews SET state_json=?,version=?,head_hash=?
    WHERE organization_id=? AND project_id=? AND id=? AND version=? AND head_hash=?`,
    [JSON.stringify(state), state.version, event.eventHash, ...v.scopeValues(state.scope), state.id,
      input.previousVersion, head]);
  if (saved.changes !== 1) v.fail('VERSION_CONFLICT');
  return { state, event, replayed: false };
}
async function saveVerdict(db, input) {
  const { state, proof } = input;
  await db.run(`INSERT INTO relation_review_verdicts VALUES(?,?,?,?,?,?,?)`,
    [...v.scopeValues(state.scope), state.id, state.revision, proof.hash,
      JSON.stringify(proof.payload), JSON.stringify(proof.receipt)]);
}
async function verdict(db, input) {
  const row = await db.get(`SELECT * FROM relation_review_verdicts
    WHERE organization_id=? AND project_id=? AND review_id=? AND revision=?`,
  [...v.scopeValues(input.scope), input.id, input.revision]);
  if (!row) v.fail('VERDICT_NOT_FOUND', 404);
  const proof = native.validate({ payload: JSON.parse(row.payload_json), receipt: JSON.parse(row.receipt_json), hash: row.verdict_hash });
  const b = proof.payload.binding;
  if (b.reviewId !== input.id || b.revision !== input.revision || v.digest(b.scope) !== v.digest(inputScope(input))) v.fail('VERDICT_BINDING');
  return proof;
}
async function history(db, state) {
  const rows = await db.all(`SELECT * FROM relation_review_events
    WHERE organization_id=? AND project_id=? AND review_id=? ORDER BY version LIMIT 129`,
  [...v.scopeValues(state.scope), state.id]);
  if (rows.length !== state.version + 1 || rows.length > 128) v.fail('HISTORY_INTEGRITY');
  let head = '';
  return rows.map((row, version) => {
    const saved = checkedEvent(row);
    if (saved.event.previousHash !== head || saved.state.version !== version) v.fail('HISTORY_INTEGRITY');
    head = saved.event.eventHash;
    return saved;
  });
}

module.exports = { insert, load, replay, commit, saveVerdict, verdict, history };
