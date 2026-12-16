'use strict';

async function assertUnscopedAllowed(mission) {
  if (!mission.agentId) return;
  const db = await require('../src/db').getDatabase();
  const agent = await db.get('SELECT id,execution_mode,parent_agent_id FROM agents WHERE id=?', mission.agentId);
  if (!agent) return;
  const parentId = agent.execution_mode === 'worker' ? agent.parent_agent_id : agent.id;
  const bindings = [['mission_model_budget_scopes', 'parent_agent_id'],
    ['experimental_model_budget_scopes', 'parent_id']];
  for (const [table, column] of bindings) {
    const exists = await db.get("SELECT name FROM sqlite_master WHERE type='table' AND name=?", table);
    if (!exists) continue;
    if (await db.get(`SELECT 1 AS bound FROM ${table} WHERE ${column}=? LIMIT 1`, parentId)) {
      throw Object.assign(new Error('A persisted parent model budget scope cannot be omitted from a Codex session.'), {
        code: 'MISSION_MODEL_BUDGET_SCOPE_REQUIRED' });
    }
  }
}

module.exports = { assertUnscopedAllowed };
