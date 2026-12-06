/**
 * Biomimicry Handler: Sesquizygotic Twins (Jumeaux Semi-Identiques)
 *
 * Simulates dispermic fertilization (1 maternal foundation base + 2 paternal heuristic vectors)
 * resolving into twin agents sharing 100% maternal invariants and 50% paternal traits (75% overall similarity).
 */


// In-memory registry of sesquizygotic pairs
let SESQUIZYGOTIC_REGISTRY = new Map();

async function handleDispermicSplit(args) {
  return { configured: true, success: false, status: 'unsupported_runtime_operation',
    execution_scope: 'metadata_simulation', runtime_agent_created: false,
    canonical_relations_created: false,
    error: 'Sesquizygotic runtime agent creation is not implemented; no agents or lineage edges were written.' };
}

function handleInspect(args) {
  const pairId = args.pair_id;
  const record = SESQUIZYGOTIC_REGISTRY.get(pairId);

  if (!record) {
    return {
      configured: true,
      success: false,
      status: 'not_found',
      error: `Sesquizygotic pair [${pairId}] not found.`
    };
  }

  return {
    configured: true,
    success: true,
    status: 'inspected',
    pair_id: pairId,
    maternal_hash: record.maternalHash,
    overall_overlap: record.overallGeneticOverlap,
    twins: record.twins.map(t => ({
      agentId: t.agentId,
      toolsCount: t.epigeneticBlend.activeTools.length,
      consensus: t.epigeneticBlend.consensusOrientation
    }))
  };
}

function handleStatus(args) {
  const pairId = args.pair_id;
  if (pairId) {
    return handleInspect(args);
  }

  const allPairs = Array.from(SESQUIZYGOTIC_REGISTRY.values()).map(r => ({
    pairId: r.pairId,
    overlap: r.overallGeneticOverlap,
    twinCount: r.twins.length
  }));

  return {
    configured: true,
    success: true,
    total_pairs: allPairs.length,
    pairs: allPairs
  };
}

async function handle(args, run) {
  const action = (args && args.action) || 'status';

  switch (action) {
    case 'dispermic_fertilization_and_split':
      return await handleDispermicSplit(args);
    case 'inspect_genetic_overlap':
      return handleInspect(args);
    case 'status':
    default:
      return handleStatus(args);
  }
}


// ── Persistance adaptive hors process ──────────────────────────────────────
let _sesquizygoticRegistryPersistent = false;

function _ensuresesquizygoticRegistryPersistent() {
  // require lazy pour éviter circularité
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  if (_sesquizygoticRegistryPersistent || !adaptivePersister || !adaptivePersister.getAdaptivePersister) return;
  try {
    const persister = adaptivePersister.getAdaptivePersister();
    if (!persister) return;
    // Réhydrate depuis DB
    const stored = persister.getMcpBiomimicryRegistry ? persister.getMcpBiomimicryRegistry('mcp_bio::sesquizygotic_split', 'SESQUIZYGOTIC_REGISTRY') : null;
    const mapToUse = stored && stored.size ? stored : SESQUIZYGOTIC_REGISTRY;
    const persistentMap = persister.makePersistentMap ? persister.makePersistentMap('mcp_bio::sesquizygotic_split', 'SESQUIZYGOTIC_REGISTRY', mapToUse) : mapToUse;
    SESQUIZYGOTIC_REGISTRY = persistentMap;
    // Remplacer la référence exportée par le proxy persistant
    Object.defineProperty(module.exports, 'SESQUIZYGOTIC_REGISTRY', {
      value: persistentMap,
      writable: true,
      configurable: true
    });
    _sesquizygoticRegistryPersistent = true;
  } catch (_) { /* best-effort */ }
}

function setAdaptivePersister(persister) {
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  adaptivePersister.setAdaptivePersister && adaptivePersister.setAdaptivePersister(persister);
  _ensuresesquizygoticRegistryPersistent();
}

function getAdaptivePersister() {
  return require('../../adaptiveStateBootstrap');
}

function getSnapshot() {
  const map = module.exports.SESQUIZYGOTIC_REGISTRY || SESQUIZYGOTIC_REGISTRY;
  const obj = {};
  if (map instanceof Map) {
    for (const [k, v] of map.entries()) obj[k] = v;
  }
  return obj;
}

function onMutation(snapshot) {
  // La Map est déjà persistée par le proxy ; on ne fait rien de plus.
}

_ensuresesquizygoticRegistryPersistent();

module.exports = {
  handle,
  SESQUIZYGOTIC_REGISTRY,
  setAdaptivePersister,
  getAdaptivePersister,
  getSnapshot,
  onMutation};
