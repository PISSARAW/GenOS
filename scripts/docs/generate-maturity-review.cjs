'use strict';

const fs = require('node:fs');
const path = require('node:path');
const inventory = require('../../backend/src/services/ontogenesis/canonicalConceptInventory');
const canonical = require('../../backend/src/services/ontogenesis/canonicalConceptRegistry');
const capabilities = require('../../backend/src/services/capabilityAccessMatrix');
const runtime = require('../../backend/src/services/conceptRegistryService');
const graph = require('../../backend/src/services/capabilityGraphService');
const philosophy = require('../../backend/src/philosophy/conceptRegistry');
const variants = require('../../backend/src/services/morphogenesis/registry/variantCatalog');

function cell(value) {
  const text = Array.isArray(value) ? value.join(', ') : String(value ?? '—');
  return text.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function table(headers, rows) {
  return [headers, headers.map(() => '---'), ...rows]
    .map(row => `| ${row.map(cell).join(' | ')} |`).join('\n') + '\n';
}

function canonicalSections() {
  const entries = inventory.entries();
  const resolved = canonical.resolveConceptReferences(entries.map(entry => entry.id));
  return Object.entries(inventory.inventory()).map(([domain, ids]) => {
    const rows = entries.flatMap((entry, index) => entry.domain === domain ? [[
      entry.id, resolved[index].id, resolved[index].source, resolved[index].access,
      resolved[index].available === true, resolved[index].executable === true,
      resolved[index].reason
    ]] : []);
    if (rows.length !== ids.length) throw new Error('Canonical coverage mismatch');
    return `### ${domain} — ${rows.length} entrées\n\n` + table([
      'Terme', 'Résolution', 'Source du raccord', 'Accès déclaré',
      'Disponible sans topologie', 'Exécutable déclaré sans topologie', 'Réserve du résolveur'
    ], rows);
  }).join('\n');
}

function capabilitySection() {
  return '## Capacités topologiques — accès, pas qualification\n\n' + table([
    'Capacité', 'État du registre', 'Surface', 'Outils déclarés', 'Outils sans route/catalogue'
  ], capabilities.fullMatrix().map(entry => [entry.capability, entry.state, entry.level,
    entry.tools, [...entry.missingFromCatalog, ...entry.missingRoutes]]));
}

function runtimeSection() {
  return '## Concepts du registre runtime\n\n' + table([
    'Identifiant', 'Kind', 'Maturité déclarée', 'Outils', 'Primitives', 'Tests référencés'
  ], Object.values(runtime.getAllConcepts()).map(entry => [entry.id, entry.kind,
    entry.maturity, entry.tools, entry.primitives, entry.tests]));
}

function graphSection() {
  return '## Graphe de capacités — déclarations\n\n' + table([
    'Clé', 'Identifiant', 'Catégorie', 'Maturité déclarée', 'Outils', 'Primitives'
  ], Object.entries(graph.getAllConcepts()).map(([key, entry]) => [key, entry.id,
    entry.category, entry.maturity, entry.tools, entry.primitives]));
}

function philosophySection() {
  const result = philosophy.validateRegistry();
  if (!result.valid) throw new Error(result.errors.join('\n'));
  return '## Philosophie — les 420 dispositions individuelles\n\n'
    + 'Les statuts et dispositions viennent du registre normalisé. Aucun ne donne '
    + 'une autorité ni une promotion. `implemented` ne signifie pas vérité philosophique.\n\n'
    + table(['Concept', 'Domaine', 'Statut déclaré', 'Disposition', 'Service'],
      result.concepts.map(entry => [entry.id, entry.domain, entry.status,
        entry.implementationDisposition, entry.service]));
}

function workerSection() {
  const workers = require('../../backend/src/services/agents/workerKindService');
  return '## Workers — contrats des 20 types\n\n'
    + 'La qualification de mission bornée et ses limites sont détaillées dans '
    + '[qualification-workers.md](qualification-workers.md).\n\n'
    + table(['Type', 'Famille', 'Artefact', 'Phénotype d’autorité', 'Capacités'],
      Object.entries(workers.KINDS).map(([id, entry]) => [id, ...entry, workers.KIND_CAPABILITIES[id]]));
}

function organizationSection() {
  const organizations = require('../../backend/src/services/dynamicOrganizationService').ORGANIZATIONS;
  return '## Organisations dynamiques — 20 profils Node\n\n'
    + table(['Profil', 'Topologie interne', 'Échange', 'Visibilité', 'Routage'],
      Object.entries(organizations).map(([id, entry]) => [id, entry.topology,
        entry.exchange, entry.visibility, entry.routing]));
}

function relationSection() {
  const relations = require('../../backend/src/services/crossAgentRelationalService');
  return '## Relations — les 29 types\n\n'
    + 'La [revue relationnelle](audit-relations-inter-agents-2026-11-25.md) '
    + 'sépare le constat initial des corrections P1 et des trois parcours P2. '
    + 'La classe ne constitue ni une permission ni une preuve d’indépendance.\n\n'
    + table(['Type', 'Classes possibles'], [...relations.RELATION_TYPES].map(id => [id,
      Object.entries(relations.RELATION_CLASSES).filter(([, entry]) => entry.types.has(id)).map(([key]) => key)]));
}

function variantSection() {
  const rows = variants.topologyNames().sort().flatMap(name =>
    variants.topologyVariants(name).map(entry => [name, entry.variantId, entry.maturity, entry.source]));
  return '## Variantes — 99 entrées, aucune promotion implicite\n\n'
    + table(['Topologie', 'Variante', 'Maturité déclarée', 'Source'], rows);
}

function strategySection() {
  const families = ['coreStrategies', 'temporalCollectiveStrategies',
    'knowledgeResilienceStrategies', 'animalControlStrategies'];
  const entries = families.flatMap(name => require(`../../backend/src/strategies/families/${name}`));
  return '## Stratégies — 95 descriptions de méthode\n\n'
    + table(['Identifiant', 'Primitives déclarées'], entries.map(entry => [entry.id, entry.primitives]));
}

function render(date) {
  return `# Inventaire exhaustif des registres GenOS — ${date}\n\n`
    + '- **Statut** : relevé reproductible des déclarations ; qualification individuelle non déduite.\n'
    + `- **Commande** : \`node scripts/docs/generate-maturity-review.cjs --date ${date}\`.\n`
    + '- **Analyse humaine et niveaux de preuve** : [bilan de maturité](bilan-maturite-genos-2026-12-06.md).\n\n'
    + '## Comment lire ce relevé\n\n'
    + 'Une ligne décrit exactement ce que le registre annonce. La résolution est effectuée sans '
    + 'topologie, sans lease, sans mission et sans appel de fournisseur. `available`, `executable`, '
    + '`ready`, `implemented` et `operationnel` sont des résultats de catalogue, **pas des tests '
    + 'de mission exécutés par ce générateur**. Un alias peut renvoyer à un handler générique '
    + 'sans implémenter tout le concept. Un contrat worker non exécutable dans ce résolveur '
    + 'peut néanmoins être exécuté par le dispatcher Node. Les notions répétées entre domaines '
    + 'restent répétées ; les compteurs ne s’additionnent pas.\n\n'
    + '## Les 712 entrées canoniques, dans leurs 24 domaines\n\n'
    + canonicalSections() + '\n'
    + [capabilitySection(), runtimeSection(), graphSection(), philosophySection(),
      workerSection(), organizationSection(), relationSection(), variantSection(), strategySection()].join('\n');
}

function main() {
  const position = process.argv.indexOf('--date');
  const date = position >= 0 ? process.argv[position + 1] : '2026-12-06';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Expected --date YYYY-MM-DD');
  const filename = path.resolve(__dirname, `../../docs/06-qualite-preuves/inventaire-maturite-${date}.md`);
  const content = render(date);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(filename) || fs.readFileSync(filename, 'utf8') !== content) {
      throw new Error('Maturity inventory is absent or stale; regenerate it.');
    }
  } else fs.writeFileSync(filename, content);
  console.log(`Maturity declarations inventory: ${filename}`);
}

main();
