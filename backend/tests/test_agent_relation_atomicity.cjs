'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./helpers/agentRelationFixture.cjs');
const relations = require('../src/services/crossAgentRelationalService');
const twins = require('../src/services/mcpBioTools/handlers/conjoinedTwinBind');
const chimera = require('../src/services/mcpBioTools/handlers/chimericMerge');
let world;
test.before(async () => { world = await fixture.create(); });
test.beforeEach(async () => {
  await world.db.run('DELETE FROM plasmid_bindings');
  await world.db.run('DELETE FROM agent_relations');
  twins.conjoinedTwinRegistry.clear();
  chimera.chimericRegistry.clear();
});
test.after(async () => {
  await twins.conjoinedTwinRegistry.flushPersistence?.();
  await chimera.chimericRegistry.flushPersistence?.();
  await world.close();
});

function twinInput(action) {
  return { action, pair_id: 'atomic-pair', twin_a: 'a', twin_b: 'b', force: true,
    organization_id: world.scope.organizationId, project_id: world.scope.projectId };
}

test('plasmid admission is idempotent under concurrent retries and rejects changed operation content', async () => {
  const input = { db: world.db, ...world.scope, plasmidId: 'module', sourceAgentId: 'a',
    targetAgentId: 'b', metadata: { artifactHash: 'version-1' } };
  const [first, retry] = await Promise.all([relations.recordPlasmid(input), relations.recordPlasmid(input)]);
  assert.equal(first.id, retry.id);
  assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM plasmid_bindings')).n, 1);
  assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agent_relations')).n, 1);
  await assert.rejects(relations.recordPlasmid({ ...input, metadata: { artifactHash: 'version-2' } }),
    { code: 'RELATION_OPERATION_CONFLICT' });
});

test('an old plasmid retry cannot take ownership back after a later transfer', async () => {
  const input = { db: world.db, ...world.scope, plasmidId: 'module', sourceAgentId: 'a', targetAgentId: 'b' };
  await relations.recordPlasmid(input);
  await relations.recordPlasmid({ ...input, sourceAgentId: 'b', targetAgentId: 'c' });
  await assert.rejects(relations.recordPlasmid(input), { code: 'RELATION_OPERATION_CONFLICT' });
  assert.equal((await world.db.get('SELECT owner_agent_id FROM plasmid_bindings')).owner_agent_id, 'c');
});

test('twin separation persists once, survives registry loss and never resurrects the old binding', async () => {
  assert.equal((await twins.handleConjoinedTwinBind(twinInput('bind_conjoined_twins'))).success, true);
  twins.conjoinedTwinRegistry.clear();
  const separated = await twins.handleConjoinedTwinBind(twinInput('sever_conjoined_bind'));
  assert.equal(separated.success, true);
  const id = relations.stableRelationId('twin', 'conjoined:atomic-pair');
  const first = await relations.getRelation({ db: world.db, id });
  assert.equal(first.metadata.state, 'revoked');
  assert.equal(first.metadata.status, 'severed');
  await twins.handleConjoinedTwinBind(twinInput('sever_conjoined_bind'));
  assert.deepEqual((await relations.getRelation({ db: world.db, id })).metadata, first.metadata);
  await assert.rejects(twins.handleConjoinedTwinBind(twinInput('bind_conjoined_twins')),
    { code: 'RELATION_OPERATION_CONFLICT' });
});

test('a failed SQL separation leaves the live twin registry unchanged', async () => {
  await twins.handleConjoinedTwinBind(twinInput('bind_conjoined_twins'));
  const prior = structuredClone(twins.conjoinedTwinRegistry.get('atomic-pair'));
  const run = world.db.run;
  world.db.run = async (sql, ...args) => {
    if (sql.includes('UPDATE agent_relations')) throw new Error('injected-write-failure');
    return run.call(world.db, sql, ...args);
  };
  try {
    await assert.rejects(twins.handleConjoinedTwinBind(twinInput('sever_conjoined_bind')), /injected-write-failure/);
    assert.deepEqual(twins.conjoinedTwinRegistry.get('atomic-pair'), prior);
  } finally { world.db.run = run; }
});

test('chimera origins commit together and retries reject changed fusion content', async () => {
  const args = { action: 'fuse_mosaic', mosaic_id: 'young', branch_genome: 'a',
    branch_epigenome: 'missing', tools: ['inspect'],
    organization_id: world.scope.organizationId, project_id: world.scope.projectId };
  await assert.rejects(chimera.handleChimericMerge(args), /FOREIGN KEY/);
  assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agent_relations')).n, 0);
  assert.equal(chimera.chimericRegistry.get('young').status, 'uninitialized');
  args.branch_epigenome = 'b';
  await chimera.handleChimericMerge(args);
  await chimera.handleChimericMerge(args);
  assert.equal((await world.db.get('SELECT COUNT(*) AS n FROM agent_relations')).n, 2);
  await assert.rejects(chimera.handleChimericMerge({ ...args, tools: ['write'] }),
    { code: 'RELATION_OPERATION_CONFLICT' });
});
