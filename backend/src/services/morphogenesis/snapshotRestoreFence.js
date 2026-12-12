'use strict';

const SAME_SCOPE = `other.organization_id=source.organization_id
  AND other.project_id=source.project_id AND other.mission_id=source.mission_id`;
const SUCCESSOR = `SELECT 1 FROM morphogenesis_transition_snapshots other
  JOIN morphogenesis_snapshot_order newer ON newer.snapshot_id=other.snapshot_id
  JOIN morphogenesis_snapshot_order older ON older.snapshot_id=source.snapshot_id
  WHERE ${SAME_SCOPE} AND newer.sequence>older.sequence AND other.status='committed'`;

function conflict(code, message) { return Object.assign(new Error(message), { code }); }

async function beginRestore(input) {
  const result = await input.db.run(`UPDATE morphogenesis_transition_snapshots AS source
    SET status='restoring', error=?, updated_at=CURRENT_TIMESTAMP
    WHERE source.snapshot_id=? AND source.status IN ('applying','prepared')
    AND EXISTS (SELECT 1 FROM morphogenesis_snapshot_order WHERE snapshot_id=source.snapshot_id)
    AND NOT EXISTS (${SUCCESSOR})
    AND NOT EXISTS (SELECT 1 FROM morphogenesis_transition_snapshots other WHERE ${SAME_SCOPE}
      AND other.snapshot_id<>source.snapshot_id AND other.status IN ('applying','restoring'))`,
  input.error || null, input.id);
  if (result.changes === 1) return;
  const superseded = await input.db.get(`SELECT 1 FROM morphogenesis_transition_snapshots source
    WHERE source.snapshot_id=? AND EXISTS (${SUCCESSOR})`, input.id);
  if (superseded) throw conflict('MORPHOGENESIS_SNAPSHOT_SUPERSEDED',
    'A later committed transition prevents restoring this snapshot.');
  throw conflict('MORPHOGENESIS_SNAPSHOT_STATE_CONFLICT', 'Snapshot cannot be restored.');
}

async function markApplying(input) {
  const result = await input.db.run(`UPDATE morphogenesis_transition_snapshots AS source
    SET status='applying', authority_json=?, updated_at=CURRENT_TIMESTAMP
    WHERE source.snapshot_id=? AND source.status='prepared'
    AND NOT EXISTS (SELECT 1 FROM morphogenesis_transition_snapshots other WHERE ${SAME_SCOPE}
      AND other.snapshot_id<>source.snapshot_id AND other.status='restoring')`,
  JSON.stringify(input.authority), input.id);
  if (result.changes !== 1) throw conflict('MORPHOGENESIS_SNAPSHOT_STATE_CONFLICT',
    'Snapshot is not prepared or its scope is restoring.');
}

module.exports = { beginRestore, markApplying };
