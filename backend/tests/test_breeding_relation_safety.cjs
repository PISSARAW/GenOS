'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const breeding = require('../src/services/breedingRelationshipService');
let world;
test.beforeEach(async () => { world = await fixture.create(); });
test.afterEach(async () => world.close());

test('self reproduction is rejected even with an explicit kinship override', async () => {
  await assert.rejects(breeding.assertCompatible(world.db,
    { parentA: 'a', parentB: 'a', scope: world.scope, allowRelatedParents: true }),
  { code: 'BREEDING_DISTINCT_PARENTS_REQUIRED' });
});

test('transitive ancestry and implicit siblings are rejected while unrelated pairs remain admissible', async () => {
  for (const [sourceAgentId, targetAgentId] of [['grand', 'parent'], ['parent', 'young'], ['parent', 'b']]) {
    await world.edge({ sourceAgentId, targetAgentId, relationType: 'parent' });
  }
  for (const [parentA, parentB] of [['grand', 'young'], ['young', 'grand'], ['young', 'b']]) {
    await assert.rejects(breeding.assertCompatible(world.db, { parentA, parentB, scope: world.scope }),
      { code: 'BREEDING_CLOSE_KIN_REJECTED' });
  }
  await breeding.assertCompatible(world.db, { parentA: 'a', parentB: 'c', scope: world.scope });
  await breeding.assertCompatible(world.db,
    { parentA: 'grand', parentB: 'young', scope: world.scope, allowRelatedParents: true });
});

test('automatic selection skips related candidates and selects the next active admissible partner', async () => {
  await world.edge({ sourceAgentId: 'a', targetAgentId: 'b', relationType: 'sibling' });
  await world.edge({ sourceAgentId: 'a', targetAgentId: 'b', relationType: 'bonded_partner' });
  await world.edge({ sourceAgentId: 'a', targetAgentId: 'c', relationType: 'partner' });
  assert.equal(await breeding.selectPartner(world.db,
    { parentA: 'a', workspaceId: 'relations', scope: world.scope }), 'c');
});

test('canonical lineage still prevents reproduction when social projections are absent', async () => {
  for (const id of ['grand', 'parent', 'young']) {
    await world.db.run("INSERT INTO lineage_nodes(id,workspace_id,label,node_type,agent_id) VALUES (?,'relations',?,?,?)",
      id, id, id === 'grand' ? 'core' : 'agent', id);
  }
  for (const [source, target] of [['grand', 'parent'], ['parent', 'young']]) {
    await world.db.run('INSERT INTO lineage_edges(id,workspace_id,source_node_id,target_node_id,edge_type) VALUES (?, ?, ?, ?, ?)',
      `${source}-${target}`, 'relations', source, target, 'lineage');
  }
  await assert.rejects(breeding.assertCompatible(world.db,
    { parentA: 'grand', parentB: 'young', scope: world.scope }), { code: 'BREEDING_CLOSE_KIN_REJECTED' });
});

test('revocation during native crossover prevents the final birth transaction', async () => {
  await world.edge({ id: 'partner', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'partner' });
  const cli = require('../src/services/genosCli');
  const previous = cli.runCrossover;
  cli.runCrossover = async () => {
    await world.db.run("UPDATE agent_relations SET metadata_json=json_set(metadata_json,'$.state','revoked') WHERE id='partner'");
    return { ok: true, json: { success: true, engine: 'test-only' } };
  };
  try {
    const result = await require('../src/services/primitiveHandlers/evolutionBreed').breed({ parentA: 'a' });
    assert.equal(result.success, false);
    assert.match(result.error, /partner or bonded_partner/);
    assert.equal((await world.db.get("SELECT COUNT(*) AS n FROM agents WHERE role='offspring'")).n, 0);
  } finally { cli.runCrossover = previous; }
});

test('task-state DAG edges do not become genetic parentage through their agent projections', async () => {
  for (const [id, agent] of [['state-a', 'a'], ['state-c', 'c']]) {
    await world.db.run(`INSERT INTO lineage_nodes(id,workspace_id,label,node_type,agent_id)
      VALUES (?,'relations',?,'checkpoint',?)`, id, id, agent);
  }
  await world.db.run(`INSERT INTO lineage_edges(id,workspace_id,source_node_id,target_node_id,edge_type)
    VALUES ('task-transition','relations','state-a','state-c','transition')`);
  await breeding.assertCompatible(world.db, { parentA: 'a', parentB: 'c', scope: world.scope });
});
