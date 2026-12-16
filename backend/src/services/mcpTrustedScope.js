'use strict';

const FIELDS = {
  agentId: 'agentId', agent_id: 'agentId', authorId: 'agentId', createdBy: 'agentId',
  organizationId: 'organizationId', organization_id: 'organizationId',
  projectId: 'projectId', project_id: 'projectId',
  workspaceId: 'workspaceId', workspace_id: 'workspaceId',
  orchestratorId: 'orchestratorId', orchestrator_id: 'orchestratorId'
};

function scopeDenied(message) {
  return Object.assign(new Error(message), { code: 'MCP_CALLER_SCOPE_DENIED' });
}

async function trustedScope(context) {
  if (!context.agentId) throw scopeDenied('Authenticated MCP caller identity is required.');
  const db = await require('../db').getDatabase();
  const row = await db.get(`SELECT a.id, a.parent_agent_id, a.workspace_id,
    w.organization_id, w.project_id FROM agents a
    JOIN workspaces w ON w.id = a.workspace_id WHERE a.id = ?`, context.agentId);
  if (!row?.organization_id || !row.project_id) {
    throw scopeDenied('MCP caller requires a tenant-scoped workspace.');
  }
  return { agentId: row.id, workspaceId: row.workspace_id, organizationId: row.organization_id,
    projectId: row.project_id, orchestratorId: row.parent_agent_id || row.id };
}

function bindInput(input, scope) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw scopeDenied('Primitive input must be an object.');
  for (const [field, key] of Object.entries(FIELDS)) {
    if (input[field] != null && input[field] !== scope[key]) throw scopeDenied(`Caller cannot override ${field}.`);
  }
  if (Object.hasOwn(input, 'db')) throw scopeDenied('Caller cannot supply a database connection.');
  const result = { ...input, ...scope, databaseOnly: true };
  for (const [field, key] of Object.entries(FIELDS)) result[field] = scope[key];
  bindNestedInputs({ input, scope, result });
  return result;
}

function bindNestedInputs({ input, scope, result }) {
  for (const nested of ['args', 'context']) {
    if (input[nested] !== undefined) result[nested] = bindInput(input[nested], scope);
  }
}

async function bindTrustedInput(args, context) {
  return bindInput(args, await trustedScope(context));
}

module.exports = { bindTrustedInput };
