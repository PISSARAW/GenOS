'use strict';

async function migrateGuardianships(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS guardian_policies (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT NOT NULL,
    guardian_id TEXT NOT NULL, dependent_id TEXT NOT NULL, principal_id TEXT NOT NULL,
    guardian_edge TEXT NOT NULL, dependent_edge TEXT NOT NULL,
    valid_until_ms INTEGER NOT NULL, approval_ttl_ms INTEGER NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('active','suspended','revoked')),
    version INTEGER NOT NULL DEFAULT 0, installation_hash TEXT NOT NULL,
    installed_by TEXT NOT NULL,
    PRIMARY KEY(organization_id,project_id,id),
    UNIQUE(organization_id,project_id,dependent_id), CHECK(guardian_id <> dependent_id)
  );
  CREATE TABLE IF NOT EXISTS guardian_requests (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, operation_id TEXT NOT NULL,
    policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, pair_hash TEXT NOT NULL,
    request_hash TEXT NOT NULL, request_json TEXT NOT NULL CHECK(json_valid(request_json)),
    valid_until_ms INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')),
    decided_by TEXT, decided_at_ms INTEGER,
    PRIMARY KEY(organization_id,project_id,operation_id)
  );
  CREATE TABLE IF NOT EXISTS guardian_policy_events (
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, policy_id TEXT NOT NULL,
    version INTEGER NOT NULL, state TEXT NOT NULL, principal_id TEXT NOT NULL,
    at_ms INTEGER NOT NULL, PRIMARY KEY(organization_id,project_id,policy_id,version)
  );`);
}

module.exports = { migrateGuardianships };
