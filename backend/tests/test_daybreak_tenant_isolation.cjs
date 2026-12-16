'use strict';

const assert = require('node:assert/strict');
const sqlite = require('sqlite');
const sqlite3 = require('sqlite3');
const dbModule = require('../src/db');
const { bindTrustedInput } = require('../src/services/mcpTrustedScope');
const { replaySource } = require('../src/services/memoryTenantScope');
const { runSleepCycle } = require('../src/services/sleepCycle');

async function fixture() {
  const db = await sqlite.open({ filename: ':memory:', driver: sqlite3.Database });
  await db.exec(`CREATE TABLE workspaces (id TEXT, organization_id TEXT, project_id TEXT);
    CREATE TABLE agents (id TEXT, workspace_id TEXT, parent_agent_id TEXT);
    CREATE TABLE projects (id TEXT, organization_id TEXT, status TEXT);
    CREATE TABLE project_memberships (project_id TEXT, principal_id TEXT, role TEXT);
    CREATE TABLE organization_memberships (organization_id TEXT, principal_id TEXT, role TEXT);
    CREATE TABLE trajectories (id TEXT, workspace_id TEXT, created_at TEXT, status TEXT, is_exceptional INTEGER, diff_lines TEXT);
    CREATE TABLE genome_decisions (id TEXT, synaptic_weight REAL, category TEXT, organization_id TEXT, project_id TEXT);
    CREATE TABLE memory_synapses (source_id TEXT, target_id TEXT, weight REAL, receptor_density REAL,
      c3_opsonization REAL, cd47_expression REAL, spine_morphology TEXT, activity_history INTEGER, organization_id TEXT, project_id TEXT);
    INSERT INTO workspaces VALUES ('wa', 'oa', 'pa'), ('wb', 'ob', 'pb');
    INSERT INTO agents VALUES ('caller', 'wa', NULL);
    INSERT INTO projects VALUES ('pa', 'oa', 'active');
    INSERT INTO project_memberships VALUES ('pa', 'viewer-key', 'viewer');
    INSERT INTO trajectories VALUES ('own', 'wa', '2026-01-01', 'active', 0, '[{"action":"own"}]'),
      ('foreign', 'wb', '2099-01-01', 'active', 0, '[{"action":"secret"}]');
    INSERT INTO genome_decisions VALUES ('own', 1, 'test', 'oa', 'pa'), ('foreign', 1, 'test', 'ob', 'pb');`);
  return db;
}

async function viewerCannotMaintainMemory() {
  const express = require('express');
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { isAuthenticated: true, keyId: 'viewer-key', permissions: [] };
    next();
  });
  app.use('/memory', require('../src/routes/memoryRoutes'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/memory/sleep`, {
      method: 'POST', headers: { 'x-organization-id': 'oa', 'x-project-id': 'pa' }
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, 'TENANT_WRITE_FORBIDDEN');
  } finally { await new Promise((resolve) => server.close(resolve)); }
}

async function explicitGlobalMaintenance(db) {
  const transmission = require('../src/services/synapticTransmissionService');
  const previous = transmission.absorbExosomes;
  let drains = 0;
  transmission.absorbExosomes = async () => {
    drains++;
    return { success: true, absorbedCount: 0, engramsStored: 0, plasmidsAssimilated: 0 };
  };
  try {
    const result = await runSleepCycle(db, { globalMaintenance: true,
      enableProceduralConsolidation: false, weightDecayFactor: 1 });
    assert.equal(result.success, true, result.error);
    assert.equal(drains, 1, 'Only explicit internal global maintenance drains the global queue');
  } finally { transmission.absorbExosomes = previous; }
}

async function primitiveScope(db) {
  const context = { agentId: 'caller' };
  const bound = await bindTrustedInput({ args: { task: 'safe' } }, context);
  assert.equal(bound.args.organizationId, 'oa');
  assert.equal(bound.args.workspaceId, 'wa');
  assert.equal(bound.args.agentId, 'caller');
  assert.equal(bound.args.databaseOnly, true);
  for (const args of [{ agentId: '../escape' }, { organizationId: 'ob' }, { workspaceId: 'wb' },
    { args: { agent_id: 'victim' } }, { context: { project_id: 'pb' } }, { db: {} }]) {
    await assert.rejects(bindTrustedInput(args, context), { code: 'MCP_CALLER_SCOPE_DENIED' });
  }
  await assert.rejects(bindTrustedInput({}, {}), { code: 'MCP_CALLER_SCOPE_DENIED' });
  const adapter = require('../src/services/strategyExecutionAdapter');
  const original = adapter.executePrimitive;
  const originalPipeline = adapter.executePipelineWithFeedback;
  let executions = 0;
  adapter.executePrimitive = async (_name, input) => { executions++; assert.equal(input.agentId, 'caller'); return { success: true }; };
  adapter.executePipelineWithFeedback = async () => { executions++; return { success: true }; };
  try {
    const tools = require('../src/services/mcpStrategyTools');
    const denied = await tools.executeStrategyTool('genos_execute_primitive', { primitive_name: 'cherry_pick', args: { agentId: 'victim' } }, context);
    assert.equal(denied.success, false);
    assert.match(denied.output.error, /cannot override agentId/);
    const pipeline = await tools.executeStrategyTool('genos_execute_strategy_pipeline', {
      primitives: ['compile_memory'], context: { organizationId: 'ob' }
    }, context);
    assert.equal(pipeline.success, false);
    assert.match(pipeline.output.error, /cannot override organizationId/);
    assert.equal(executions, 0);
    const allowed = await tools.executeStrategyTool('genos_execute_primitive', { primitive_name: 'cherry_pick', args: { task: 'safe' } }, context);
    assert.equal(allowed.success, true, JSON.stringify(allowed));
    assert.equal(executions, 1);
  } finally {
    adapter.executePrimitive = original;
    adapter.executePipelineWithFeedback = originalPipeline;
  }
}

async function main() {
  const db = await fixture();
  const previous = dbModule.getDatabase;
  dbModule.getDatabase = async () => db;
  const scope = { organizationId: 'oa', projectId: 'pa' };
  try {
    await primitiveScope(db);
    await viewerCannotMaintainMemory();
    assert.equal((await replaySource(db, {}, scope)).id, 'own');
    await assert.rejects(replaySource(db, { trajectoryId: 'foreign' }, scope), { status: 404 });
    await assert.rejects(replaySource(db, { trajectory: { id: 'foreign' } }, scope), { status: 404 });
    await assert.rejects(replaySource(db, {}, {}), { status: 403 });
    await assert.rejects(runSleepCycle(db), /explicit tenant scope/);
    const slept = await runSleepCycle(db, { ...scope, weightDecayFactor: 0.5, enableProceduralConsolidation: false });
    assert.equal(slept.success, true, slept.error);
    assert.equal((await db.get("SELECT synaptic_weight FROM genome_decisions WHERE id = 'own'")).synaptic_weight, 0.5);
    assert.equal((await db.get("SELECT synaptic_weight FROM genome_decisions WHERE id = 'foreign'")).synaptic_weight, 1);
    assert.equal(slept.exosomesAbsorbed, 0, 'Tenant maintenance must not drain the global exosome queue');
    await explicitGlobalMaintenance(db);
    console.log('Daybreak primitive caller binding, cross-tenant replay denial and isolated sleep mutations passed.');
  } finally { dbModule.getDatabase = previous; await db.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
