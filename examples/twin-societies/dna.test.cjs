'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const world = require('./world.cjs');
const { createIndividual, validateGenome, CAPABILITY } = require('./dna.cjs');

const residents = world.initialize(123).agents;

test('six distinct actual GenOS GDNA v2 genomes decode and express inherited personas', () => {
  const individuals = residents.map(a => createIndividual(a, 'seed:123'));
  assert.equal(new Set(individuals.map(a => a.genome.contentHash)).size, 6);
  assert.equal(new Set(individuals.map(a => a.genome.genomeId)).size, 6);
  for (const [index, individual] of individuals.entries()) {
    const { decoded, phenotype } = validateGenome(JSON.parse(JSON.stringify(individual)));
    const agent = residents[index];
    assert.equal(decoded.raw.subarray(0, 4).toString(), 'GDNA');
    assert.equal(decoded.format, 'AgentDNA/v2');
    assert.equal(decoded.alphabet, 'ACGTPZBS');
    assert.equal(decoded.maternal.bitsPerBase, 3);
    assert.equal(decoded.meta.name, agent.name);
    assert.equal(decoded.meta.status, 'DRAFT');
    assert.equal(decoded.signed, false);
    assert.equal(decoded.maternal.instruction, agent.name + ':inhabitant');
    assert.equal(phenotype.role, 'inhabitant');
    assert.equal(phenotype.prompt, agent.aspiration);
    assert.equal(phenotype.trait, agent.trait);
    assert.deepEqual(phenotype.capabilities, [CAPABILITY]);
    assert.deepEqual(phenotype.tools, []);
    assert.equal(phenotype.temp, 0.35);
    assert.ok(phenotype.expressed >= 7);
  }
});

test('native DNA detects corrupt bytes, invalid identities and mismatched phenotypes', () => {
  const individual = createIndividual(residents[0]);
  const raw = Buffer.from(individual.genome.nativeDnaBase64, 'base64');
  raw[raw.length - 1] ^= 1;
  assert.throws(() => validateGenome({
    ...individual, genome: { ...individual.genome, nativeDnaBase64: raw.toString('base64') }
  }), /CRC mismatch/);
  assert.throws(() => validateGenome({ ...individual, individualId: 'impostor' }), /identity mismatch/);
  assert.throws(() => validateGenome({
    ...individual, phenotype: { ...individual.phenotype, focus: 'changed' }
  }), /phenotype mismatch/);
});

test('stable birth records for matching seed and identity, distinct across seeds', () => {
  const first = createIndividual(residents[0], 'seed:123').genome;
  assert.deepEqual(first, createIndividual(residents[0], 'seed:123').genome);
  assert.notEqual(first.genomeId, createIndividual(residents[0], 'seed:124').genome.genomeId);
});
