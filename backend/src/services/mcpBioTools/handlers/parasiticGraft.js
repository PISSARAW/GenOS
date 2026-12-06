const { probeBioFeature } = require('../featureProbe');
const crypto = require('crypto');
const { quoteCliArg } = require('../shellQuote');

// Registry for active autosite-parasite grafts
const parasiticGraftRegistry = new Map(); /* persisterHook: parasiticGraftRegistry */

function getGraft(graftId) {
  if (!parasiticGraftRegistry.has(graftId)) {
    parasiticGraftRegistry.set(graftId, {
      graftId,
      autositeAgentId: 'agent-autosite-viable',
      arrestedTwinId: 'agent-twin-arrested',
      graftedLimbs: [], // array of subordinate tools/functions
      harvestedTokens: 0,
      status: 'ungrafted',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  return parasiticGraftRegistry.get(graftId);
}

function handleParasiticGraft(args = {}, run) {
  const options = parasiticGraftOptions(args);
  if (options.status === 'invalid_args') return options;
  const { action, autositeId, graftId, arrestedId, limbs } = options;

  const { cliOutput, cliFailed, cliErrorText } = probeBioFeature(run, `genos biomimicry bio-feature --feature parasitic_graft --action ${quoteCliArg(action)} --param graft_id=${quoteCliArg(graftId)}`);
  if (cliFailed) {
    return { configured: true, success: false, status: 'tool_error', error: cliErrorText };
  }

  const graft = getGraft(graftId);

  if (action === 'graft_arrested_twin') {
    return ParasiticGraftGraftArrestedTwin({ args, action, autositeId, graftId, arrestedId, limbs, graft, cliOutput, cliFailed, cliErrorText });
  }

  if (action === 'invoke_parasitic_limb') {
    return ParasiticGraftInvokeParasiticLimb({ args, action, autositeId, graftId, arrestedId, limbs, graft, cliOutput, cliFailed, cliErrorText });
  }

  // Default: status
  return {
    configured: true,
    success: true,
    status: 'active',
    execution_scope: 'metadata_simulation',
    runtime_graft_applied: false,
    transport: 'autosite_parasitic_plane',
    graft_id: graftId,
    autosite: graft.autositeAgentId,
    parasite: graft.arrestedTwinId,
    limbs_count: graft.graftedLimbs.length,
    status_label: graft.status,
    output: `Parasitic graft '${graftId}' (${graft.arrestedTwinId} -> ${graft.autositeAgentId}) status: ${graft.status}.`
  };
}

function handleParasiticGraftError(e) {
  return {
    configured: true,
    success: false,
    status: 'tool_error',
    transport: 'autosite_parasitic_plane',
    output: e.stdout ? e.stdout.toString() : e.message
  };
}


// ── Persistance adaptive hors process ──────────────────────────────────────
let _parasiticGraftRegistryPersistent = false;

function _ensureparasiticGraftRegistryPersistent() {
  // require lazy pour éviter circularité
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  if (_parasiticGraftRegistryPersistent || !adaptivePersister || !adaptivePersister.getAdaptivePersister) return;
  try {
    const persister = adaptivePersister.getAdaptivePersister();
    if (!persister) return;
    // Réhydrate depuis DB
    const stored = persister.getMcpBiomimicryRegistry ? persister.getMcpBiomimicryRegistry('mcp_bio::parasitic_graft', 'parasiticGraftRegistry') : null;
    const mapToUse = stored && stored.size ? stored : parasiticGraftRegistry;
    const persistentMap = persister.makePersistentMap ? persister.makePersistentMap('mcp_bio::parasitic_graft', 'parasiticGraftRegistry', mapToUse) : mapToUse;
    // Remplacer la référence exportée par le proxy persistant
    Object.defineProperty(module.exports, 'parasiticGraftRegistry', {
      value: persistentMap,
      writable: true,
      configurable: true
    });
    _parasiticGraftRegistryPersistent = true;
  } catch (_) { /* best-effort */ }
}

function setAdaptivePersister(persister) {
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  adaptivePersister.setAdaptivePersister && adaptivePersister.setAdaptivePersister(persister);
  _ensureparasiticGraftRegistryPersistent();
}

function getAdaptivePersister() {
  return require('../../adaptiveStateBootstrap');
}

function getSnapshot() {
  const map = module.exports.parasiticGraftRegistry || parasiticGraftRegistry;
  const obj = {};
  if (map instanceof Map) {
    for (const [k, v] of map.entries()) obj[k] = v;
  }
  return obj;
}

function onMutation(snapshot) {
  // La Map est déjà persistée par le proxy ; on ne fait rien de plus.
}

_ensureparasiticGraftRegistryPersistent();

module.exports = {
  handleParasiticGraft,
  handleParasiticGraftError,
  parasiticGraftRegistry,
  setAdaptivePersister,
  getAdaptivePersister,
  getSnapshot,
  onMutation};

function ParasiticGraftGraftArrestedTwin({ args, action, autositeId, graftId, arrestedId, limbs, graft, cliOutput, cliFailed, cliErrorText }) {
  graft.autositeAgentId = autositeId;
  graft.arrestedTwinId = arrestedId;
  graft.graftedLimbs = limbs;
  graft.harvestedTokens = Number(args.harvested_residual_tokens) || 12500;
  graft.status = 'parasite_assimilated_as_limb';
  graft.updatedAt = new Date().toISOString();

  return {
    configured: true,
    success: true,
    status: 'graft_metadata_recorded',
    execution_scope: 'metadata_simulation',
    runtime_graft_applied: false,
    transport: 'autosite_parasitic_plane',
    graft_id: graftId,
    autosite_agent_id: autositeId,
    assimilated_twin_id: arrestedId,
    grafted_limbs_count: limbs.length,
    limbs: graft.graftedLimbs,
    harvested_tokens: null,
    simulated_residual_tokens: graft.harvestedTokens,
    output: `Graft metadata recorded for '${arrestedId}' and '${autositeId}'; no runtime capability or token account was changed.`
  };
  }

function ParasiticGraftInvokeParasiticLimb({ args, action, autositeId, graftId, arrestedId, limbs, graft, cliOutput, cliFailed, cliErrorText }) {
  const limbName = args.limb_name || (graft.graftedLimbs[0] ? graft.graftedLimbs[0].limbName : 'default_limb');
  const limb = graft.graftedLimbs.find(l => l.limbName === limbName);

  if (!limb) {
    return {
      configured: true,
      success: false,
      status: 'limb_not_found',
      transport: 'autosite_parasitic_plane',
      graft_id: graftId,
      output: `Parasitic limb '${limbName}' not found on autosite '${graft.autositeAgentId}'.`
    };
  }

  return {
    configured: true,
    success: false,
    status: 'unsupported_runtime_operation',
    execution_scope: 'metadata_simulation',
    runtime_limb_invoked: false,
    transport: 'autosite_parasitic_plane',
    graft_id: graftId,
    autosite_agent_id: graft.autositeAgentId,
    invoked_limb: limbName,
    overhead_tokens_consumed: null,
    result: null,
    output: `Limb '${limbName}' exists only as metadata; no runtime executor is connected.`
  };
  }

function parasiticGraftOptions(args) {
  const action = args.action || 'status';
  // Hôte obligatoire (host_id ou autosite_id): aucun défaut silencieux.
  const autositeId = args.host_id || args.autosite_id;
  if (autositeId === undefined || autositeId === null || String(autositeId).trim() === '') {
    return { configured: true, success: false, status: 'invalid_args', error: 'host_id: is required.' };
  }
  const graftId = args.graft_id || `graft-${Date.now()}`;
  const arrestedId = args.arrested_twin_id || 'agent-twin-stalled';
  const limbs = Array.isArray(args.limbs) ? args.limbs : [
    { limbName: 'auxiliary_ast_parser', capability: 'ast_analysis', costRating: 0.1 },
    { limbName: 'residual_memory_cache', capability: 'fast_lookup', costRating: 0.05 }
  ];
  return { action, autositeId, graftId, arrestedId, limbs };
}
