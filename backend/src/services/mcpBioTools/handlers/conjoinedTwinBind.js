const { probeBioFeature } = require('../featureProbe');
const crypto = require('crypto');
const { quoteCliArg } = require('../shellQuote');
const twinRelations = require('./conjoinedTwinRelations');

// Registry for active conjoined twin pairs
let conjoinedTwinRegistry = new Map(); /* persisterHook: conjoinedTwinRegistry */

function getPair(pairId) {
  if (!conjoinedTwinRegistry.has(pairId)) {
    conjoinedTwinRegistry.set(pairId, {
      pairId,
      twinA: 'agent-twin-A',
      twinB: 'agent-twin-B',
      sharedOrgans: ['shared_token_pool', 'thalamic_sensory_bridge', 'atomic_io_lock'],
      sharedTokenPool: 50000,
      vitalCouplingScore: 1.0,
      status: 'unbound',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }
  return conjoinedTwinRegistry.get(pairId);
}

async function handleConjoinedTwinBind(args = {}, run) {
  const options = conjoinedTwinBindOptions(args);
  if (options.status === 'invalid_args') return options;
  const { action, pairId, twinA, twinB, initialPool, organs } = options;

  const { cliOutput, cliFailed, cliErrorText } = probeBioFeature(run, `genos biomimicry bio-feature --feature conjoined_twin --action ${quoteCliArg(action)} --param pair_id=${quoteCliArg(pairId)}`);
  if (cliFailed) {
    return { configured: true, success: false, status: 'tool_error', error: cliErrorText };
  }

  const pair = getPair(pairId);

  if (action === 'bind_conjoined_twins') {
    return conjoinedTwinBindBindConjoinedTwins({ args, pairId, twinA, twinB, initialPool, organs, pair });
  }

  if (action === 'transfuse_shared_resource') {
    return conjoinedTwinBindTransfuseSharedResource({ args, pairId, twinA, twinB, pair });
  }

  if (action === 'sever_conjoined_bind') {
    return conjoinedTwinBindSeverConjoinedBind({ args, pairId, twinA, twinB, organs, pair });
  }

  // Default: status
  return {
    configured: true,
    success: true,
    status: 'active',
    transport: 'visceral_conjoined_plane',
    pair_id: pairId,
    twins: [pair.twinA, pair.twinB],
    shared_pool: pair.sharedTokenPool,
    vital_coupling: pair.vitalCouplingScore,
    status_label: pair.status,
    output: `Conjoined pair '${pairId}' (${pair.twinA} <-> ${pair.twinB}) status: ${pair.status}.`
  };
}

function handleConjoinedTwinBindError(e) {
  return {
    configured: true,
    success: false,
    status: 'tool_error',
    transport: 'visceral_conjoined_plane',
    output: e.stdout ? e.stdout.toString() : e.message
  };
}


// ── Persistance adaptive hors process ──────────────────────────────────────
let _conjoinedTwinRegistryPersistent = false;

function _ensureconjoinedTwinRegistryPersistent() {
  // require lazy pour éviter circularité
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  if (_conjoinedTwinRegistryPersistent || !adaptivePersister || !adaptivePersister.getAdaptivePersister) return;
  try {
    const persister = adaptivePersister.getAdaptivePersister();
    if (!persister) return;
    // Réhydrate depuis DB
    const stored = persister.getMcpBiomimicryRegistry ? persister.getMcpBiomimicryRegistry('mcp_bio::conjoined_twin', 'conjoinedTwinRegistry') : null;
    const mapToUse = stored && stored.size ? stored : conjoinedTwinRegistry;
    const persistentMap = persister.makePersistentMap ? persister.makePersistentMap('mcp_bio::conjoined_twin', 'conjoinedTwinRegistry', mapToUse) : mapToUse;
    conjoinedTwinRegistry = persistentMap;
    // Remplacer la référence exportée par le proxy persistant
    Object.defineProperty(module.exports, 'conjoinedTwinRegistry', {
      value: persistentMap,
      writable: true,
      configurable: true
    });
    _conjoinedTwinRegistryPersistent = true;
  } catch (_) { /* best-effort */ }
}

function setAdaptivePersister(persister) {
  const adaptivePersister = require('../../adaptiveStateBootstrap');
  adaptivePersister.setAdaptivePersister && adaptivePersister.setAdaptivePersister(persister);
  _ensureconjoinedTwinRegistryPersistent();
}

function getAdaptivePersister() {
  return require('../../adaptiveStateBootstrap');
}

function getSnapshot() {
  const map = module.exports.conjoinedTwinRegistry || conjoinedTwinRegistry;
  const obj = {};
  if (map instanceof Map) {
    for (const [k, v] of map.entries()) obj[k] = v;
  }
  return obj;
}

function onMutation(snapshot) {
  // La Map est déjà persistée par le proxy ; on ne fait rien de plus.
}

_ensureconjoinedTwinRegistryPersistent();

module.exports = {
  handleConjoinedTwinBind,
  handleConjoinedTwinBindError,
  conjoinedTwinRegistry,
  setAdaptivePersister,
  getAdaptivePersister,
  getSnapshot,
  onMutation};

async function conjoinedTwinBindBindConjoinedTwins({ args, pairId, twinA, twinB, initialPool, organs, pair }) {
  await twinRelations.bind({ args, pairId, twinA, twinB, initialPool, organs });
  if (pair.status === 'conjoined_visceral_link_active') return conjoinedBindingResult(pair);
  pair.twinA = twinA;
  pair.twinB = twinB;
  pair.sharedOrgans = organs;
  pair.sharedTokenPool = initialPool;
  pair.vitalCouplingScore = 0.98;
  pair.status = 'conjoined_visceral_link_active';
  pair.updatedAt = new Date().toISOString();
  conjoinedTwinRegistry.set(pairId, pair);

  return conjoinedBindingResult(pair);
}

function conjoinedBindingResult(pair) {
  return {
    configured: true,
    success: true,
    status: 'twins_conjoined',
    execution_scope: 'metadata_simulation',
    runtime_coupling_applied: false,
    transport: 'visceral_conjoined_plane',
    pair_id: pair.pairId,
    twins: [pair.twinA, pair.twinB],
    shared_organs: pair.sharedOrgans,
    shared_token_pool: pair.sharedTokenPool,
    vital_coupling_score: pair.vitalCouplingScore,
    output: `Conjoined-pair metadata recorded for '${pair.twinA}' and '${pair.twinB}'. Shared organs are labels only; no runtime coupling was applied.`
  };
}

async function conjoinedTwinBindTransfuseSharedResource({ args, pairId, twinA, twinB, pair }) {
  const amount = args.amount === undefined ? 1000 : Number(args.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { configured: true, success: false, status: 'invalid_args', error: 'amount must be a positive safe integer.' };
  }
  const recipient = args.recipient === undefined ? pair.twinA : args.recipient;
  if (recipient !== pair.twinA && recipient !== pair.twinB) {
    return { configured: true, success: false, status: 'invalid_args', error: 'recipient must be one of the bound twins.' };
  }

  if (pair.sharedTokenPool < amount) {
    return {
      configured: true,
      success: false,
      status: 'vital_depletion',
      transport: 'visceral_conjoined_plane',
      pair_id: pairId,
      available_pool: pair.sharedTokenPool,
      output: `Transfusion rejected: shared visceral token pool depleted (${pair.sharedTokenPool} < ${amount}).`
    };
  }

  pair.sharedTokenPool -= amount;
  pair.updatedAt = new Date().toISOString();

  return {
    configured: true,
    success: true,
    status: 'transfusion_complete',
    execution_scope: 'metadata_simulation',
    runtime_recipient_credited: false,
    transport: 'visceral_conjoined_plane',
    pair_id: pairId,
    recipient,
    amount_transfused: amount,
    remaining_shared_pool: pair.sharedTokenPool,
    output: `Recorded a ${amount}-token ledger debit for '${recipient}'. The runtime account was not credited; ${pair.sharedTokenPool} tokens remain in the simulated pool.`
  };
}

async function conjoinedTwinBindSeverConjoinedBind({ args, pairId, twinA, twinB, organs, pair }) {
  const stored = await twinRelations.read(args);
  if (args.force !== true && stored.metadata.status !== 'severed') {
    return {
      configured: true,
      success: false,
      status: 'separation_surgery_high_risk',
      transport: 'visceral_conjoined_plane',
      pair_id: pairId,
      vital_coupling_score: pair.vitalCouplingScore,
      output: `Surgical separation blocked: vital coupling score is ${pair.vitalCouplingScore}. Set force=true or decouple shared organs first.`
    };
  }

  const separated = await twinRelations.sever(args);
  const next = { ...pair, twinA: separated.sourceAgentId, twinB: separated.targetAgentId,
    sharedOrgans: separated.metadata.sharedOrgans, status: 'surgically_separated',
    vitalCouplingScore: 0, updatedAt: new Date(separated.metadata.updatedAtMs).toISOString() };
  conjoinedTwinRegistry.set(pairId, next);

  return {
    configured: true,
    success: true,
    status: 'surgically_separated',
    execution_scope: 'metadata_simulation',
    runtime_coupling_applied: false,
    transport: 'visceral_conjoined_plane',
    pair_id: pairId,
    output: `Conjoined-pair metadata for '${next.twinA}' and '${next.twinB}' was separated; historical shared origin is retained.`
  };
}

function conjoinedTwinBindOptions(args) {
  const action = args.action || 'status';
  // pair_id obligatoire: aucun défaut Date.now() silencieux (rejet invalid_args).
  if (args.pair_id === undefined || args.pair_id === null || String(args.pair_id).trim() === '') {
    return { configured: true, success: false, status: 'invalid_args', error: 'pair_id: is required.' };
  }
  const pairId = args.pair_id;
  const twinA = args.twin_a || 'agent-core-A';
  const twinB = args.twin_b || 'agent-core-B';
  const initialPool = Number(args.shared_tokens) || 50000;
  const organs = Array.isArray(args.shared_organs) ? args.shared_organs : ['shared_token_pool', 'thalamic_sensory_bridge', 'atomic_io_lock'];
  return { action, pairId, twinA, twinB, initialPool, organs };
}
