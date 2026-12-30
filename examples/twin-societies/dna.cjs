'use strict';

const crypto = require('node:crypto');
const { crc32 } = require('node:zlib');
const { Packr } = require('../../backend/node_modules/msgpackr');
const native = require('../../backend/src/services/agentDna');
const { FORMAT_VERSION, HEADER_LEN } = require('../../backend/src/services/agentDna/container');
const { HACHIMOJI_COUNT_FLAG } = require('../../backend/src/services/agentDna/packing');
const worker = require('../../backend/src/services/workerGenomeExpression');

const CAPABILITY = 'society.action';
const SECTION_LENGTH = 16;
const packr = new Packr({ useRecords: false, moreTypes: false, variableMapSize: true });

function identity(agent, namespace) {
  const uuid = crypto.createHash('sha256')
    .update(JSON.stringify([namespace, agent.id, agent.name]))
    .digest().subarray(0, 16);
  // Deterministic UUIDv8 (custom experiment-local identity), no external authority.
  uuid[6] = (uuid[6] & 15) | 128;
  uuid[8] = (uuid[8] & 63) | 128;
  return uuid;
}

// A v0alpha1 AgentGenome manifest matching genos-dna/src/compile.rs inputs.
// No task, collective goal or external tools beyond the original world rules.
function manifest(agent) {
  if (![agent.id, agent.name, agent.trait, agent.aspiration].every(x => typeof x === 'string' && x.trim())) {
    throw Error('Invalid inhabitant identity');
  }
  return {
    apiVersion: 'v0alpha1', kind: 'AgentGenome', metadata: { name: agent.name, version: '0.1.0' },
    identity: { role: 'inhabitant', name: agent.name, name_meaning: agent.trait },
    objectives: { primary: agent.aspiration, operational_mode: 'autonomous' },
    capabilities: [CAPABILITY], tool_policy: { allowed_tools: [] },
    model_policy: { preferred: 'qwen2.5-3b-instruct' }
  };
}

// Minimal native v2 wire encoder, following crates/genos-genome/src/dna.rs,
// crates/genos-dna/src/{wire,packing,header,codec}. 3-bit bases are UTF-8 bytes
// padded with zero bits (not a fake JSON "genome"). No phenotype cache or seal.
function strand(instruction) {
  const bytes = Buffer.from(instruction, 'utf8');
  const count = Math.ceil(bytes.length * 8 / 3);
  const packed = Buffer.alloc(Math.ceil(count * 3 / 8));
  bytes.copy(packed);
  return { packed, count: HACHIMOJI_COUNT_FLAG + count };
}

function strandSection(value) {
  const { packed, count } = strand(value);
  const header = Buffer.alloc(4);
  header.writeUInt32LE(count);
  return Buffer.concat([header, packed]);
}

function gene(locus, instruction) {
  const { packed, count } = strand(instruction);
  return [locus, packed, count, 0, false, 1, false, null, null, []];
}

function genes(agent, spec) {
  return Object.fromEntries(Object.entries({
    CAP_SOCIETY_ACTION: CAPABILITY,
    MODEL_POLICY: JSON.stringify(spec.model_policy),
    MODEL_TEMP: '0.35', MODEL_TOPP: '0.9',
    OBJECTIVE_PRIMARY: spec.objectives.primary,
    ROLE: spec.identity.role, STRATEGY: 'tree-search',
    TRAIT: agent.trait
  }).map(([locus, instruction]) => [locus, gene(locus, instruction)]));
}

function pack(value) { return Buffer.from(packr.pack(value)); }

function sections(agent, namespace) {
  const spec = manifest(agent);
  const base = `${agent.name}:inhabitant`;
  const uuid = identity(agent, namespace);
  return new Map([
    ['CHRM', strandSection(base)],
    ['CHRP', strandSection(base)],
    ['GENE', pack(genes(agent, spec))],
    ['META', pack([agent.name, 0, 'diploid', 50, uuid, uuid, [], 0, {
      inhabitant: agent.id, experiment: namespace
    }, 'DRAFT'])],
    ['PROV', pack(['examples/twin-societies/dna.cjs', 'examples/twin-societies/README.md',
      [], null, [], null, null, null])]
  ]);
}

function assemble(source) {
  const payloads = [...source.values()];
  const payload = Buffer.concat(payloads);
  const header = Buffer.alloc(HEADER_LEN);
  const table = Buffer.alloc(source.size * SECTION_LENGTH);
  header.write('GDNA');
  header.writeUInt16LE(FORMAT_VERSION, 4);
  header.writeUInt16LE(1 << 6, 6); // little-endian scalar flag, no SIGN or PHEN
  header.writeUInt16LE(source.size, 8);
  header.writeUInt32LE(HEADER_LEN + table.length + payload.length, 12);
  header.writeUInt32LE(crc32(payload), 16);
  header.writeUInt32LE(crc32(header.subarray(0, 20)), 20);
  let offset = HEADER_LEN + table.length;
  let index = 0;
  for (const [tag, bytes] of source) {
    table.write(tag, index);
    table.writeUInt32LE(offset, index + 4);
    table.writeUInt32LE(bytes.length, index + 8);
    table.writeUInt32LE(crc32(bytes), index + 12);
    offset += bytes.length;
    index += SECTION_LENGTH;
  }
  return Buffer.concat([header, table, payload]);
}

function express(model) {
  // Both native AgentDNA decoding + native worker phenotype validation.
  const expressed = worker.express(native.workerGenes(model));
  return { ...model.phenotype, ...expressed, focus: expressed.prompt, trait: model.genes.TRAIT.instruction };
}

function createIndividual(agent, namespace = 'twin-societies') {
  const raw = assemble(sections(agent, namespace));
  const decoded = native.decodeBuffer(raw);
  const phenotype = express(decoded);
  const individual = {
    individualId: agent.id, role: phenotype.role,
    capabilities: phenotype.capabilities,
    genome: {
      format: decoded.format, alphabet: decoded.alphabet, contentHash: decoded.contentHash,
      genomeId: decoded.meta.genomeId, dnaStatus: decoded.meta.status,
      capabilities: phenotype.capabilities, nativeDnaBase64: raw.toString('base64'),
      genes: decoded.genes
    },
    phenotype
  };
  validateGenome(individual);
  return individual;
}

function validateGenome(individual) {
  const genome = individual.genome;
  if (!genome?.nativeDnaBase64) throw Error('Native resident genome missing');
  const decoded = native.decodeBuffer(Buffer.from(genome.nativeDnaBase64, 'base64'));
  if (decoded.contentHash !== genome.contentHash || decoded.meta.genomeId !== genome.genomeId
    || decoded.meta.labels.inhabitant !== individual.individualId) throw Error('Native genome identity mismatch');
  const phenotype = express(decoded);
  if (decoded.genes.TRAIT.instruction !== individual.phenotype.trait
    || phenotype.prompt !== individual.phenotype.focus || phenotype.role !== individual.role
    || !phenotype.capabilities.includes(CAPABILITY) || phenotype.tools.length) {
    throw Error('Native phenotype mismatch');
  }
  return { decoded, phenotype };
}

module.exports = { createIndividual, validateGenome, CAPABILITY, manifest };
