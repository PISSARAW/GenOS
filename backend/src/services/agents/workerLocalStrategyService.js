'use strict';

const { createHash } = require('node:crypto');
const { withTransaction } = require('../../db');
const enforcement = require('./workerContractEnforcement');

function denied(message) {
  return Object.assign(new Error(message), { code: 'WORKER_LOCAL_STRATEGY_DENIED' });
}

async function ensure(db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS worker_local_strategy_choices (
    worker_id TEXT NOT NULL, mission_id TEXT NOT NULL, sequence INTEGER NOT NULL,
    parent_id TEXT NOT NULL, contract_hash TEXT NOT NULL, strategy TEXT NOT NULL,
    reason TEXT NOT NULL, receipt_hash TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY(worker_id,mission_id,sequence))`);
}

async function authorizedContract(db, input) {
  const agent = await require('../agentAuthorityService').authorizeMission(db, {
    agentId: input.agentId, orchestratorAgentId: input.parentId });
  if (agent.execution_mode !== 'worker') throw denied('A local strategy choice requires a worker.');
  const mission = await db.get(`SELECT m.status,m.orchestrator_agent_id FROM missions m
    JOIN mission_agents a ON a.mission_id=m.mission_id WHERE m.mission_id=? AND a.agent_id=?`,
  input.missionId, input.agentId);
  if (mission?.status !== 'active' || mission.orchestrator_agent_id !== input.parentId) {
    throw denied('Worker strategy requires its active parent mission.');
  }
  await enforcement.enforcePersistedWorkerTool(db, input.agentId, {
    toolName: 'genos_change_strategy', args: { strategy: input.strategy, reason: input.reason } });
  const contract = JSON.parse(agent.metadata_json).workerContract;
  const allowed = contract.mission.allowedStrategies || ['controlled_probe', 'bounded_search', 'causal_bisection'];
  if (!allowed.includes(input.strategy)) throw denied('Unassigned worker strategy.');
  if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.length > 4096) {
    throw denied('A bounded strategy choice reason is required.');
  }
  return contract;
}

async function select(db, input) {
  if (!input.missionId) throw denied('Active mission identity required.');
  await ensure(db);
  return withTransaction(db, async () => {
    const contract = await authorizedContract(db, input);
    const contractHash = createHash('sha256').update(JSON.stringify(contract)).digest('hex');
    const prior = await db.get(`SELECT * FROM worker_local_strategy_choices
      WHERE worker_id=? AND mission_id=? ORDER BY sequence DESC LIMIT 1`, input.agentId, input.missionId);
    if (prior && prior.contract_hash !== contractHash) throw denied('Strategy contract changed inside the active mission.');
    const sequence = (prior?.sequence || 0) + 1;
    if (sequence > contract.limits.maxStrategyChanges) throw denied('Worker strategy quota exhausted.');
    const choice = { workerId: input.agentId, parentId: input.parentId, missionId: input.missionId,
      sequence, strategy: input.strategy, reason: input.reason, contractHash };
    const hash = createHash('sha256').update(JSON.stringify(choice)).digest('hex');
    await db.run(`INSERT INTO worker_local_strategy_choices
      (worker_id,mission_id,sequence,parent_id,contract_hash,strategy,reason,receipt_hash,created_at)
      VALUES(?,?,?,?,?,?,?,?,?)`, input.agentId, input.missionId, sequence, input.parentId,
    contractHash, input.strategy, input.reason, hash, new Date().toISOString());
    return { configured: true, success: true, status: 'completed', ...choice,
      changed: prior?.strategy !== input.strategy, evidence: [`worker-strategy:${hash}`],
      scope: 'worker_local_selection', executesStrategy: false };
  });
}

module.exports = { select };
