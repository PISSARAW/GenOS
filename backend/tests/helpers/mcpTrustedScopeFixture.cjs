'use strict';

async function registerTestCaller({ databasePath, agentId }) {
  const database = require('../../src/db');
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const db = await database.getDatabase(databasePath);
  try {
    await db.run("INSERT INTO organizations (id, name) VALUES ('mcp-fixture-org', 'MCP fixture organization')");
    await db.run("INSERT INTO projects (id, organization_id, name) VALUES ('mcp-fixture-project', 'mcp-fixture-org', 'MCP fixture project')");
    await db.run(`INSERT INTO workspaces (id, name, path, organization_id, project_id)
      VALUES ('mcp-fixture-workspace', 'MCP fixture workspace', ?, 'mcp-fixture-org', 'mcp-fixture-project')`, process.cwd());
    await db.run(`INSERT INTO agents (id, name, role, status, execution_mode, workspace_id)
      VALUES (?, 'MCP fixture caller', 'tester', 'idle', 'orchestrator', 'mcp-fixture-workspace')`, agentId);
  } finally {
    await database.closeDatabase();
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
  return { agentId };
}

module.exports = { registerTestCaller };
