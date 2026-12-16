'use strict';

const contract = require('./experimentalBudgetContract');
const transaction = (db, action) => require('../db').withTransaction(db, action);

async function ensure(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS experimental_model_budget_scopes (
    id TEXT PRIMARY KEY, parent_id TEXT NOT NULL, mission_id TEXT NOT NULL,
    organization_id TEXT NOT NULL, project_id TEXT NOT NULL, workspace_id TEXT NOT NULL,
    tokens INTEGER NOT NULL CHECK(tokens > 0), deadline_at INTEGER NOT NULL,
    halted_reason TEXT, UNIQUE(parent_id, mission_id));
    CREATE TABLE IF NOT EXISTS experimental_model_budget_sessions (
    id TEXT PRIMARY KEY, scope_id TEXT NOT NULL REFERENCES experimental_model_budget_scopes(id),
    agent_id TEXT NOT NULL, reserved_tokens INTEGER NOT NULL CHECK(reserved_tokens > 0),
    input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0,
    cached_input_tokens INTEGER NOT NULL DEFAULT 0, observed_tokens INTEGER NOT NULL DEFAULT 0,
    sequence INTEGER NOT NULL DEFAULT 0, provider_started INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK(status IN ('active','settled','uncertain','released')),
    created_at INTEGER NOT NULL, closed_at INTEGER);
    CREATE INDEX IF NOT EXISTS idx_experimental_sessions_scope
    ON experimental_model_budget_sessions(scope_id);`);
}

function scopeOf(row) {
  if (!row) contract.fail('Experimental budget scope is missing.');
  return { id: row.id, accountingMode: contract.MODE, costUsd: null, tokens: row.tokens,
    deadlineAt: row.deadline_at, organizationId: row.organization_id,
    projectId: row.project_id, workspaceId: row.workspace_id, missionId: row.mission_id };
}

async function rowFor(db, id) {
  return db.get('SELECT * FROM experimental_model_budget_scopes WHERE id=?', id);
}

async function bind(db, input) {
  await ensure(db);
  return transaction(db, async () => {
    await require('./experimentalBudgetModeFence').assertExperimental(db, input.parentId);
    const prior = await db.get(`SELECT * FROM experimental_model_budget_scopes
      WHERE parent_id=? AND mission_id=?`, input.parentId, input.missionId);
    if (prior) return reuseScope(prior, input);
    await db.run(`INSERT INTO experimental_model_budget_scopes
      (id,parent_id,mission_id,organization_id,project_id,workspace_id,tokens,deadline_at)
      VALUES(?,?,?,?,?,?,?,?)`, input.id, input.parentId, input.missionId,
    input.organizationId, input.projectId, input.workspaceId, input.budget.tokens,
    Date.now() + input.budget.latencyMs);
    return scopeOf(await rowFor(db, input.id));
  });
}

function reuseScope(prior, input) {
  const same = prior.tokens === input.budget.tokens && prior.workspace_id === input.workspaceId
    && prior.organization_id === input.organizationId && prior.project_id === input.projectId;
  if (!same) contract.fail('An existing collective budget cannot be reset or resized.');
  return scopeOf(prior);
}

async function totals(db, id) {
  return db.get(`SELECT COALESCE(SUM(observed_tokens),0) AS observedTokens,
    COALESCE(SUM(CASE WHEN status IN ('active','uncertain')
      THEN MAX(reserved_tokens,observed_tokens) ELSE observed_tokens END),0) AS chargedTokens,
    COALESCE(SUM(input_tokens),0) AS inputTokens,
    COALESCE(SUM(output_tokens),0) AS outputTokens,
    COALESCE(SUM(cached_input_tokens),0) AS cachedInputTokens,
    COALESCE(SUM(CASE WHEN status='uncertain' THEN 1 ELSE 0 END),0) AS uncertainSessions
    FROM experimental_model_budget_sessions WHERE scope_id=?`, id);
}

async function status(db, id) {
  const row = await rowFor(db, id);
  const scope = scopeOf(row);
  const usage = await totals(db, id);
  return { ...scope, ...usage, haltedReason: row.halted_reason,
    expired: Date.now() >= scope.deadlineAt,
    overrunTokens: Math.max(0, usage.observedTokens - scope.tokens),
    remainingTokens: Math.max(0, scope.tokens - usage.chargedTokens), costStatus: 'unknown' };
}

function assertAdmission(current, tokens) {
  if (current.haltedReason) contract.fail(`Collective halted: ${current.haltedReason}`);
  if (current.expired) contract.fail('Collective deadline expired.');
  if (tokens > current.remainingTokens) contract.fail('Insufficient unreserved collective tokens.');
}

async function reserve(db, input) {
  contract.positiveInteger(input.tokens, 'session reservation');
  return transaction(db, async () => {
    const current = await status(db, input.scopeId);
    assertAdmission(current, input.tokens);
    await db.run(`INSERT INTO experimental_model_budget_sessions
      (id,scope_id,agent_id,reserved_tokens,status,created_at) VALUES(?,?,?,?,'active',?)`,
    input.id, input.scopeId, input.agentId, input.tokens, Date.now());
    return current;
  });
}

async function markStarted(db, id) {
  await db.run(`UPDATE experimental_model_budget_sessions SET provider_started=1
    WHERE id=? AND status='active'`, id);
}

async function haltIfNeeded(db, id) {
  const current = await status(db, id);
  const reason = current.overrunTokens > 0 ? 'observed_token_overrun'
    : current.expired ? 'collective_deadline' : null;
  if (reason) await db.run(`UPDATE experimental_model_budget_scopes
    SET halted_reason=COALESCE(halted_reason,?) WHERE id=?`, reason, id);
  return status(db, id);
}

async function observe(db, input) {
  return transaction(db, async () => {
    const row = await db.get('SELECT * FROM experimental_model_budget_sessions WHERE id=?', input.id);
    if (!row || row.status !== 'active') contract.fail('No active experimental session.');
    await db.run(`UPDATE experimental_model_budget_sessions SET input_tokens=?,output_tokens=?,
      cached_input_tokens=?,observed_tokens=?,sequence=? WHERE id=? AND sequence<?`,
    input.usage.inputTokens, input.usage.outputTokens, input.usage.cachedInputTokens,
    input.usage.tokens, input.sequence, input.id, input.sequence);
    await haltIfNeeded(db, row.scope_id);
    if (input.usage.tokens > row.reserved_tokens) {
      await db.run(`UPDATE experimental_model_budget_scopes
        SET halted_reason=COALESCE(halted_reason,'observed_session_token_overrun') WHERE id=?`, row.scope_id);
    }
    return status(db, row.scope_id);
  });
}

async function finish(db, input) {
  return transaction(db, async () => {
    const row = await db.get('SELECT * FROM experimental_model_budget_sessions WHERE id=?', input.id);
    if (!row) contract.fail('Experimental reservation disappeared.');
    if (row.status !== 'active') return status(db, row.scope_id);
    const notStarted = !row.provider_started && row.observed_tokens === 0;
    const terminal = notStarted ? 'released' : input.complete ? 'settled' : 'uncertain';
    await db.run(`UPDATE experimental_model_budget_sessions SET status=?,closed_at=? WHERE id=?`,
      terminal, Date.now(), input.id);
    if (terminal === 'uncertain') await db.run(`UPDATE experimental_model_budget_scopes
      SET halted_reason=COALESCE(halted_reason,'usage_uncertain') WHERE id=?`, row.scope_id);
    return haltIfNeeded(db, row.scope_id);
  });
}

module.exports = { ensure, bind, rowFor, scopeOf, status, reserve, markStarted, observe, finish };
