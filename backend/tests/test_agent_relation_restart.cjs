'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fixture = require('./helpers/agentRelationFixture.cjs');
const database = require('../src/db');
const relations = require('../src/services/crossAgentRelationalService');
const lifecycle = require('../src/services/relationLifecycleService');
const neighbors = require('../src/services/socialNeighborService');
const twins = require('../src/services/mcpBioTools/handlers/conjoinedTwinBind');

function args(action) {
  return { action, pair_id: 'restart-pair', twin_a: 'a', twin_b: 'b', force: true,
    organization_id: fixture.scope.organizationId, project_id: fixture.scope.projectId };
}

async function write(filename) {
  const world = await fixture.create(filename);
  try {
    await world.edge({ id: 'partner', sourceAgentId: 'a', targetAgentId: 'b', relationType: 'partner' });
    await lifecycle.transitionRelation({ db: world.db, ...world.scope, id: 'partner',
      actorId: 'a', expectedVersion: 0, event: 'revoke' });
    await twins.handleConjoinedTwinBind(args('bind_conjoined_twins'));
    await twins.handleConjoinedTwinBind(args('sever_conjoined_bind'));
    await neighbors.recalculateNeighbors({ db: world.db, ...world.scope, radius: 11 });
    await neighbors.moveAgent({ db: world.db, ...world.scope, agentId: 'b', x: 500, y: 0, radius: 11 });
    await writeCatalog(world);
  } finally { await world.close(); }
}

async function writeCatalog(world) {
  for (const type of relations.RELATION_TYPES) {
    for (const suffix of ['from', 'to']) {
      const id = `${type}-${suffix}`;
      await world.db.run(`INSERT INTO agents(id,name,role,status,execution_mode,workspace_id)
        VALUES (?,?,'worker','idle','worker','relations')`, id, id);
    }
    await world.edge({ sourceAgentId: `${type}-from`, targetAgentId: `${type}-to`, relationType: type });
  }
}

async function readCatalog(db) {
  const profiles = require('../src/services/communication/relationshipCommunicationProfileService');
  for (const type of relations.RELATION_TYPES) {
    const list = await relations.listRelations({ db, ...fixture.scope, agentId: `${type}-from` });
    assert.equal(list[0].relationType, type);
    const profile = await profiles.deriveProfile({ db, ...fixture.scope,
      fromAgentId: `${type}-from`, toAgentId: `${type}-to` });
    assert.ok(profile.relationTypes.includes(type));
  }
  assert.equal(relations.RELATION_TYPES.size, 29);
}

async function read(filename) {
  process.env.GENOS_ADMIN_PASSWORD ||= 'relation-restart-only';
  const db = await database.getDatabase(filename);
  try {
    const active = await relations.listActiveRelations({ db, ...fixture.scope, agentId: 'a' });
    assert.deepEqual(active, []);
    const partner = await relations.getRelation({ db, id: 'partner' });
    assert.equal(partner.metadata.state, 'revoked');
    assert.equal(partner.metadata.version, 1);
    const result = await twins.handleConjoinedTwinBind(args('sever_conjoined_bind'));
    assert.equal(result.success, true);
    const row = await relations.getRelation({ db, id: relations.stableRelationId('twin', 'conjoined:restart-pair') });
    assert.equal(row.metadata.version, 1);
    assert.equal(row.metadata.state, 'revoked');
    assert.equal(twins.conjoinedTwinRegistry.get('restart-pair').status, 'surgically_separated');
    await readCatalog(db);
    console.log('Independent process reloaded all 29 types and retained revocation, spatial absence and idempotent twin separation.');
  } finally { await fixture.close(); }
}

async function main() {
  if (process.argv[2] === '--read') return read(process.argv[3]);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'genos-relation-restart-'));
  try {
    const filename = path.join(directory, 'relations.sqlite');
    await write(filename);
    execFileSync(process.execPath, [__filename, '--read', filename], { stdio: 'inherit', env: process.env });
  } finally {
    const resolved = path.resolve(directory);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    assert.ok(path.basename(resolved).startsWith('genos-relation-restart-'));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
