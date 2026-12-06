'use strict';

async function migrateRelationReviews(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS relation_reviews (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL,
    version INTEGER NOT NULL, state_json TEXT NOT NULL CHECK(json_valid(state_json)),
    head_hash TEXT NOT NULL DEFAULT '', PRIMARY KEY(organization_id,project_id,id)
  );
  CREATE TABLE IF NOT EXISTS relation_review_sources (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, review_id TEXT NOT NULL,
    revision INTEGER NOT NULL, slot TEXT NOT NULL CHECK(slot IN ('target','alternative')),
    content BLOB NOT NULL, content_hash TEXT NOT NULL, origin_json TEXT NOT NULL CHECK(json_valid(origin_json)),
    binding_hash TEXT NOT NULL, PRIMARY KEY(organization_id,project_id,review_id,revision,slot)
  );
  CREATE TABLE IF NOT EXISTS relation_review_verdicts (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, review_id TEXT NOT NULL,
    revision INTEGER NOT NULL, verdict_hash TEXT NOT NULL,
    payload_json TEXT NOT NULL CHECK(json_valid(payload_json)), receipt_json TEXT NOT NULL CHECK(json_valid(receipt_json)),
    PRIMARY KEY(organization_id,project_id,review_id,revision)
  );
  CREATE TABLE IF NOT EXISTS relation_review_events (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, operation_id TEXT NOT NULL,
    review_id TEXT NOT NULL, version INTEGER NOT NULL, request_hash TEXT NOT NULL,
    event_json TEXT NOT NULL CHECK(json_valid(event_json)),
    snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
    PRIMARY KEY(organization_id,project_id,operation_id), UNIQUE(organization_id,project_id,review_id,version)
  );`);
  for (const table of ['relation_review_sources', 'relation_review_verdicts', 'relation_review_events']) {
    for (const event of ['UPDATE', 'DELETE']) {
      await db.exec(`CREATE TRIGGER IF NOT EXISTS ${table}_${event.toLowerCase()}_immutable
        BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT,'RELATION_REVIEW_IMMUTABLE'); END`);
    }
  }
}

module.exports = { migrateRelationReviews };
