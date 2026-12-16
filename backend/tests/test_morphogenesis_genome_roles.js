'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
Object.assign(process.env, {
  NODE_ENV: 'test', GENOS_DISABLE_DOTENV: '1', GENOS_DB_PATH: ':memory:',
  GENOS_AGENT_DNA: '1', GENOS_ADMIN_PASSWORD: crypto.randomBytes(24).toString('hex')
});

const database = require('../src/db');
const store = require('../src/services/agentDnaStore');
const binding = require('../src/services/agents/agentGenomeBindingService');
const context = require('../src/services/morphogenesis/morphogenesisGenomeContext');
const { planMorphogenesis } = require('../src/services/morphogenesis/morphogenesisPlannerService');
const { activateMorphogenesisPlan } = require('../src/services/agentRuntimeAdapter/missionTopologyActivation');
const { bindDispatchGenomeBindings: bind } = require('../src/services/morphogenesis/morphogenesisGenomePlanBinding');

function plan(portfolio, topology = 'biome') {
  return planMorphogenesis(context.enrichPlanningInput({
    missionId: 'selection', proposedTopology: topology, currentState: { capabilities: [] },
    topologyProfile: { baseTopology: topology }, budget: { tokens: 100000 }
  }, portfolio));
}

function testStableRoles(portfolio) {
  const draft = plan(portfolio);
  assert.equal(draft.genomeAdmission.status, 'awaiting_roles');
  assert.ok(draft.genomeRoleContract.infrastructure.some(item => item.capability === 'SWARM_METRICS'));
  assert.ok(draft.genomeRoleContract.collective.some(item => item.capability === 'QUORUM'));
  const assignments = [{ role: 'resource_steward' }, { role: 'environment_mapper' }];
  bind(draft, assignments);
  assert.deepEqual(assignments.map(worker => worker.genomeRef), ['ResourceSteward', 'EnvironmentMapper']);
  const reversed = assignments.map(({ role }) => ({ role })).reverse();
  bind(plan(portfolio), reversed);
  assert.deepEqual(reversed.reverse(), assignments);
  const specialistRoles = Object.values(require('../src/services/syncytiumVariantWorkerService').VARIANT_WORKERS);
  const specialists = bind(plan(portfolio, 'syncytium'), specialistRoles.map(({ role }) => ({ role })));
  assert.ok(specialists.every(worker => worker.phenotype.genomeRef && worker.genomeBinding.contentHash));
  return assignments[0];
}

async function testMissingAuthority(portfolio) {
  const empty = plan({ ...portfolio, eligible: [] });
  await assert.rejects(activateMorphogenesisPlan({}, empty), { code: 'MORPHOGENESIS_GENOME_PARENT_REQUIRED' });
  await assert.rejects(activateMorphogenesisPlan({}, plan({ ...portfolio, status: 'unavailable', eligible: [] })),
    { code: 'MORPHOGENESIS_GENOME_PORTFOLIO_UNAVAILABLE' });
  const incomplete = portfolio.eligible.map(genome => ({ ...genome, capabilities: genome.capabilities.slice(0, 1) }));
  assert.equal(plan({ ...portfolio, eligible: incomplete }).genomeAdmission.status, 'blocked');
  const workers = [{ role: 'resource_steward' }, { role: 'resource_steward_almost' }];
  assert.throws(() => bind(plan(portfolio), workers), { code: 'MORPHOGENESIS_GENOME_PARENT_REQUIRED' });
  assert.equal(workers[0].genomeRef, undefined);
  assert.throws(() => bind(plan(portfolio), [workers[0]], { capabilityRequirements: ['custom_domain'] }),
    { code: 'MORPHOGENESIS_GENOME_CAPABILITY_MISSING' });
  assert.throws(() => bind(plan(portfolio), [{ role: 'resource_steward', genomeRef: 'EnvironmentMapper' }]),
    { code: 'MORPHOGENESIS_GENOME_PARENT_REQUIRED' });
}

async function testIncarnation(db, worker) {
  const request = { role: worker.role, phenotype: { genomeRef: worker.genomeRef, genomeBinding: worker.genomeBinding } };
  const select = () => binding.selectForIncarnation({ db, parent: { id: 'parent' }, request });
  assert.equal((await select()).genomeContentHash, worker.genomeBinding.contentHash);
  const changed = { ...worker, genomeBinding: { ...worker.genomeBinding, contentHash: 'changed' } };
  await assert.rejects(store.selectGenome(db, changed, {}), { code: 'MORPHOGENESIS_GENOME_PARENT_CHANGED' });
  await db.run("UPDATE agent_genomes SET organization_id='private',project_id='private' WHERE id=?", worker.genomeRef);
  await assert.rejects(select(), { code: 'GENOME_BINDING_REJECTED' });
  await db.run("UPDATE agent_genomes SET organization_id=NULL,project_id=NULL,status='candidate' WHERE id=?", worker.genomeRef);
  await assert.rejects(select(), { code: 'GENOME_BINDING_REJECTED' });
}

async function main() {
  const db = await database.getDatabase(':memory:');
  try {
    const portfolio = await context.loadMissionGenomeContext({ db });
    const worker = testStableRoles(portfolio);
    await testMissingAuthority(portfolio);
    await testIncarnation(db, worker);
  } finally {
    await database.closeDatabase();
  }
}

main().then(() => console.log('Morphogenesis role-bound AgentDNA: PASS'))
  .catch(error => { console.error(error); process.exitCode = 1; });
