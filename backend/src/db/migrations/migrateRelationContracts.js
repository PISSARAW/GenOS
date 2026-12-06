'use strict';

async function migrateRelationContracts(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS relation_contracts (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL,
    client_agent_id TEXT NOT NULL, supplier_agent_id TEXT NOT NULL,
    client_principal_id TEXT NOT NULL, supplier_principal_id TEXT NOT NULL,
    client_edge TEXT NOT NULL, supplier_edge TEXT NOT NULL,
    terms_json TEXT NOT NULL CHECK(json_valid(terms_json)), terms_hash TEXT NOT NULL,
    deadline_ms INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN
      ('requested','in_progress','delivered','correction_requested','accepted','closed','rejected','cancelled','expired')),
    version INTEGER NOT NULL, delivery_revision INTEGER NOT NULL DEFAULT 0,
    delivery_hash TEXT, accepted_hash TEXT, head_hash TEXT NOT NULL DEFAULT '',
    PRIMARY KEY(organization_id,project_id,id), CHECK(client_agent_id<>supplier_agent_id),
    CHECK(client_principal_id<>supplier_principal_id)
  );
  CREATE TABLE IF NOT EXISTS relation_contract_deliveries (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, contract_id TEXT NOT NULL,
    revision INTEGER NOT NULL, artifact_hash TEXT NOT NULL, media_type TEXT NOT NULL,
    content BLOB NOT NULL, supplier_principal_id TEXT NOT NULL, created_at_ms INTEGER NOT NULL,
    PRIMARY KEY(organization_id,project_id,contract_id,revision)
  );
  CREATE TABLE IF NOT EXISTS relation_contract_events (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, operation_id TEXT NOT NULL,
    contract_id TEXT NOT NULL, version INTEGER NOT NULL, actor_id TEXT NOT NULL,
    action TEXT NOT NULL, request_hash TEXT NOT NULL,
    receipt_json TEXT NOT NULL CHECK(json_valid(receipt_json)),
    snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),
    PRIMARY KEY(organization_id,project_id,operation_id),
    UNIQUE(organization_id,project_id,contract_id,version)
  );`);
  for (const table of ['relation_contract_deliveries', 'relation_contract_events']) {
    for (const event of ['UPDATE', 'DELETE']) {
      await db.exec(`CREATE TRIGGER IF NOT EXISTS ${table}_${event.toLowerCase()}_immutable
        BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT,'RELATION_CONTRACT_IMMUTABLE'); END`);
    }
  }
}

module.exports = { migrateRelationContracts };
