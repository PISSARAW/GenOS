/**
 * GenOS Vector Memory & Cognitive Experience Service
 * Hybrid Lexical/Vector Search, Epistemic Shield, Hebbian Plasticity, GraphRAG, and Synaptic Vesicles
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDatabase } = require('../db');
const { withTransaction } = require('../db');
const { embed, resolveEmbedding } = require('./embeddingProvider');
const synapticTransmission = require('./synapticTransmissionService');
const {
  textToVector,
  cosineSimilarity,
  scoreCorpusItem,
  evaluateMetacognition
} = require('./memoryScoring');
const { expandGraphRag } = require('./graphRagService');
const {
  cherryPickGoldenPath,
  counterfactualReplay
} = require('./trajectoryService');
const sleepCycleService = require('./sleepCycle');

const {
  SEED_EXPERIENCES,
  decodeEmbeddingBlob,
  fetchCorpus
} = require('./vectorMemoryCorpus');

function mergeGraphMemory(connected, scored) {
  const tags = [...new Set([...(connected.tags || []), ...(scored.tags || [])])];
  return {
    ...connected,
    ...scored,
    tags,
    ...(connected.synaptic_edge_weight === undefined
      ? {} : { synaptic_edge_weight: connected.synaptic_edge_weight })
  };
}

function inhibitionScope(options) {
  if (!options.organizationId) {
    return { sql: ' AND (s.organization_id IS NULL AND s.project_id IS NULL)', params: [] };
  }
  const projectClause = options.projectId ? ' AND s.project_id = ?' : '';
  const globalClause = options.includeGlobal === true
    ? ' OR (s.organization_id IS NULL AND s.project_id IS NULL)' : '';
  const tenantClause = `s.organization_id = ?${projectClause}`;
  return {
    sql: ` AND (${tenantClause}${globalClause})`,
    params: [options.organizationId, ...(options.projectId ? [options.projectId] : [])]
  };
}

function selectContextMemories(topItems, connectedItems) {
  const selected = new Map(topItems.filter(item => item.id).map(item => [item.id, item]));
  const graph = connectedItems.filter(item => item.tags?.includes('graph_association'))
    .sort((a, b) => (b.similarityScore || 0) - (a.similarityScore || 0)).slice(0, 2);
  const temporal = connectedItems.filter(item => item.tags?.some(tag => tag.startsWith('temporal_context_')))
    .sort((a, b) => (b.similarityScore || 0) - (a.similarityScore || 0)).slice(0, 2);
  const vector = connectedItems.filter(item => item.tags?.includes('vector_hop'))
    .sort((a, b) => (b.similarityScore || 0) - (a.similarityScore || 0)).slice(0, 1);
  for (const item of [...graph, ...temporal, ...vector]) {
    if (item.id && !selected.has(item.id)) selected.set(item.id, item);
  }
  return [...selected.values()];
}

class VectorMemoryService {
  async initDb() {
    return getDatabase();
  }

  async storeMemory(agentId, content, embedding = null, optionsOrTenant = {}) {
    const db = optionsOrTenant.db || (await this.initDb());
    const normalizedContent = String(content || '').trim();
    if (!normalizedContent) throw new Error('Memory content is required.');
    const orgId = optionsOrTenant.organizationId || optionsOrTenant.organization_id || null;
    const projId = optionsOrTenant.projectId || optionsOrTenant.project_id || null;
    const id = optionsOrTenant.id || `mem_${crypto.createHash('sha256').update(`${orgId || ''}\0${projId || ''}\0${agentId}\0${normalizedContent}`).digest('hex').slice(0, 32)}`;
    // Pas de retour anticipé sur doublon : l'INSERT ... ON CONFLICT ci-dessous
    // réconcilie contenu/embedding au lieu d'ignorer silencieusement la mise à jour.

    const title = optionsOrTenant.title || 'Agent Experience';
    const category = optionsOrTenant.category || 'Experience';
    const synapticWeight = Number.isFinite(Number(optionsOrTenant.synapticWeight)) ? Number(optionsOrTenant.synapticWeight) : 1.0;
    const vec = (embedding && embedding.length === 768)
      ? embedding
      : ((await embed(normalizedContent)) || textToVector(normalizedContent));
    if (!Array.isArray(vec) && !ArrayBuffer.isView(vec)) throw new Error('Memory embedding must be an array or typed array.');
    if (vec.length !== 768 || Array.from(vec).some((value) => !Number.isFinite(Number(value)))) {
      throw new Error('Memory embedding must contain exactly 768 finite numeric values.');
    }
    const float32 = new Float32Array(vec);
    const buffer = Buffer.from(float32.buffer);
    // Un contenu identique ne doit pas ressusciter l'ancien embedding :
    // le conflit met à jour contenu + embedding + métadonnées.
    const stored = await db.run(
      `INSERT INTO genome_decisions (id, title, content, embedding_blob, created_by, category, synaptic_weight, organization_id, project_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         content = excluded.content,
         embedding_blob = excluded.embedding_blob,
         category = excluded.category,
         synaptic_weight = excluded.synaptic_weight,
         last_accessed_at = CURRENT_TIMESTAMP
       WHERE genome_decisions.organization_id IS excluded.organization_id
         AND genome_decisions.project_id IS excluded.project_id`,
      id, title, normalizedContent, buffer, agentId, category, synapticWeight,
      orgId, projId
    );
    if (stored.changes === 0) throw Object.assign(new Error('Memory identifier belongs to another scope.'), { code: 'MEMORY_SCOPE_CONFLICT' });
    return id;
  }

  async deleteMemory(memoryId) {
    const db = await this.initDb();
    await db.run('DELETE FROM genome_decisions WHERE id = ?', memoryId);
  }

  async fetchCorpus(db, query, queryVec, options = {}) {
    return fetchCorpus(db, query, queryVec, options);
  }

  async searchMemory(queryOrAgent = '', optionsOrVec = {}, maybeDb = null) {
    let query = '';
    let options = {};
    let db = maybeDb;

    if (typeof queryOrAgent === 'string') {
      query = queryOrAgent;
    }
    if (optionsOrVec && typeof optionsOrVec === 'object' && !Array.isArray(optionsOrVec)) {
      options = optionsOrVec;
    } else if (Array.isArray(optionsOrVec)) {
      options = { vector: optionsOrVec, limit: typeof maybeDb === 'number' ? maybeDb : 5 };
      db = null;
    }

    if (!db) {
      db = await this.initDb();
    }

    const limit = options.limit || 5;
    const resolved = options.vector ? null : await resolveEmbedding(query);
    const queryVec = options.vector || resolved?.vector || textToVector(query);
    const retrieval = options.vector
      ? { mode: 'caller_supplied_vector', semantic: options.vectorSemantic === true,
        provider: options.vectorProvider || 'caller', locality: 'caller' }
      : resolved ? { mode: resolved.mode, semantic: resolved.semantic, provider: resolved.provider,
        model: resolved.model, locality: resolved.locality, dimensions: resolved.dimensions,
        normalization: resolved.normalization } : { mode: 'lexical_fallback', semantic: false,
        provider: 'deterministic_token_hash', locality: 'local', dimensions: queryVec.length,
        normalization: 'l2' };
    const semanticRequired = options.requireSemantic === true
      || process.env.GENOS_MEMORY_REQUIRE_SEMANTIC === 'true';
    if (semanticRequired && retrieval.semantic !== true) {
      const error = new Error('Semantic memory retrieval requires a local or remote embedding provider.');
      error.code = 'SEMANTIC_EMBEDDING_UNAVAILABLE';
      throw error;
    }

    const fetched = await this.fetchCorpus(db, query, queryVec, options);
    const fetchedCorpus = await require('./promotionMemoryReadGate').filter(db, fetched);
    const existingIds = new Set(fetchedCorpus.map(i => i.id));
    const mergedSeed = options.includeSeedExperiences === false
      ? []
      : SEED_EXPERIENCES.filter(s => !existingIds.has(s.id));
    const corpus = [...mergedSeed, ...fetchedCorpus];

    const scoredItems = corpus.map(item =>
      scoreCorpusItem(item, { query, queryVec }, options)
    );

    scoredItems.sort((a, b) => {
      const diff = b.similarityScore - a.similarityScore;
      if (Math.abs(diff) > 1e-6) return diff;
      const cosDiff = (b.cosineMetric || 0) - (a.cosineMetric || 0);
      if (Math.abs(cosDiff) > 1e-6) return cosDiff;
      return (b.rrf_score || 0) - (a.rrf_score || 0);
    });

    let limitToUse = limit;
    if (options.hormone === 'adrenaline') limitToUse = Math.max(1, Math.floor(limit / 2));
    if (options.hormone === 'dopamine') limitToUse = limit * 2;

    let topItems = scoredItems.slice(0, limitToUse);

    // GABAergic Synaptic Inhibition: filter out memories with active negative synapses
    let inhibitedIds = new Set();
    const candidateIds = scoredItems.map(i => i.id).filter(Boolean);
    if (candidateIds.length > 0 && db) {
      try {
        const placeholders = candidateIds.map(() => '?').join(',');
        const scope = inhibitionScope(options);
        const inhibitions = await db.all(
          `SELECT s.target_id FROM memory_synapses s
             JOIN genome_decisions source_node ON source_node.id = s.source_id
            WHERE s.target_id IN (${placeholders}) AND (s.weight < 0 OR s.transmitter_type = 'gaba')
              ${scope.sql}
            GROUP BY s.target_id
            HAVING SUM(CASE WHEN s.transmitter_type = 'gaba' THEN -ABS(s.weight) ELSE s.weight END) < 0`,
          [...candidateIds, ...scope.params]
        );
        inhibitedIds = new Set(inhibitions.map(i => i.target_id));
        for (const item of scoredItems) {
          if (inhibitedIds.has(item.id)) item.inhibitorySignal = 'active';
        }
        if (!options.includeInhibited) {
          topItems = scoredItems.filter(item => !inhibitedIds.has(item.id)).slice(0, limitToUse);
        } else {
          topItems = topItems.map(item => inhibitedIds.has(item.id)
            ? { ...item, inhibitorySignal: 'active' }
            : item);
        }
      } catch {}
    }

    // Epistemic Ignorance Signal if memory empty
    if (topItems.length === 0) {
      topItems.push({
        id: 'signal_ignorance',
        title: 'Cognitive State: Ignorance',
        category: 'SystemSignal',
        status: 'SUCCESS',
        summary: '[SYSTEM_SIGNAL_CRITICAL] Absence of memory. You do not know the answer. Refuse to speculate.',
        tags: ['system', 'ignorance_signal'],
        author: 'ACC_Monitor',
        createdAt: new Date().toISOString(),
        vector: [],
        synaptic_weight: 10.0,
        similarityScore: 0.0,
        cosineMetric: 0.0
      });
    }

    // GraphRAG: Spreading activation and time cells
    const connectedItems = await expandGraphRag(topItems, db, {
      hormone: options.hormone,
      corpus: scoredItems,
      ownerId: options.ownerId,
      organizationId: options.organizationId,
      projectId: options.projectId
    });
    const retrievedMemories = selectContextMemories(topItems, connectedItems);
    // Keep GraphRAG annotations while letting the hydrated, gated corpus row
    // override it (including inhibition and provenance metadata).
    const mergedById = new Map(connectedItems.map(item => [item.id, item]));
    for (const item of scoredItems) {
      const connected = mergedById.get(item.id);
      mergedById.set(item.id, connected ? mergeGraphMemory(connected, item) : item);
    }
    const allScored = [...mergedById.values()];

    // Reconsolidation par le rappel (Active Retrieval Potentiation), bornée :
    // +0.05 par rappel, plafonné à 20.0, au plus 1 fois/jour/mémoire
    // (garde-fou via last_accessed_at) pour éviter l'emballement hebbien.
    if (db && topItems.length > 0) {
      const recalledIds = topItems
        .filter(i => i.id && !String(i.id).startsWith('seed-') && i.id !== 'signal_ignorance' && i.category !== 'Trajectory')
        .map(i => i.id);
      if (recalledIds.length > 0) {
        try {
          const placeholders = recalledIds.map(() => '?').join(',');
          await db.run(
            `UPDATE genome_decisions
             SET synaptic_weight = MIN(20.0, COALESCE(synaptic_weight, 1.0) + 0.05),
                 last_accessed_at = CURRENT_TIMESTAMP
             WHERE id IN (${placeholders})
               AND (last_accessed_at IS NULL OR last_accessed_at < datetime('now', '-1 day'))`,
            ...recalledIds
          );
        } catch {}
      }
    }

    // Explicit Golden Path matching: prioritize records categorized or tagged as GoldenPath/Trajectory
    const isExplicitGolden = (item) => Boolean(
      item && (
        item.category === 'GoldenPath' ||
        item.category === 'Trajectory' ||
        (Array.isArray(item.tags) && (item.tags.includes('golden_path') || item.tags.includes('trajectory')))
      )
    );
    const explicitCandidates = allScored.filter(i => (i.status === 'SUCCESS' || !i.status || i.status === 'approved') && i.inhibitorySignal !== 'active' && isExplicitGolden(i));

    let topSuccessful;
    if (explicitCandidates.length > 0) {
      const seen = new Set();
      topSuccessful = explicitCandidates.filter(i => {
        if (!i.id || seen.has(i.id)) return false;
        seen.add(i.id);
        return true;
      }).slice(0, 3);
    } else {
      topSuccessful = [];
    }
    const topPitfalls = (scoredItems.filter(i => (i.status === 'FAILURE' || i.category === 'Failure') && i.id !== 'signal_ignorance')).slice(0, 2);

    return {
      query,
      retrieval,
      resultsCount: allScored.length,
      metacognition: evaluateMetacognition(scoredItems),
      topSuccessfulGoldenPaths: topSuccessful,
      pitfallsToAvoid: topPitfalls,
      retrievedMemories,
      allScoredExperiences: allScored
    };
  }

  async sleepCycle(db = null, options = {}) {
    return sleepCycleService.runSleepCycle(db || (await this.initDb()), options);
  }

  async releaseVesicles(engrams = [], options = {}) {
    return synapticTransmission.releaseVesicles(engrams, options);
  }

  async uptakeVesicles(targetAgentId = null, options = {}) {
    return synapticTransmission.uptakeVesicles(targetAgentId, options);
  }

  async depositExosome(params = {}) {
    return synapticTransmission.depositExosome(params);
  }

  async absorbExosomes(db = null) {
    return synapticTransmission.absorbExosomes(db);
  }

  cherryPickGoldenPath(turns) {
    return cherryPickGoldenPath(turns);
  }

  applyVerifiedBeliefs(results, beliefs) {
    try { return require('./endogenousThoughtMemoryBridge').modifySearchResults(results, beliefs); }
    catch (_) { return Array.isArray(results) ? results.slice() : results; }
  }

  counterfactualReplay(trajectory, stepIndex, alterations) {
    return counterfactualReplay(trajectory, stepIndex, alterations);
  }
}

const serviceInstance = new VectorMemoryService();

// Export class instance with bound methods + module-level helpers for full backward compatibility
module.exports = Object.assign(serviceInstance, {
  VectorMemoryService,
  mergeGraphMemory,
  textToVector,
  cosineSimilarity,
  cherryPickGoldenPath,
  counterfactualReplay,
  searchMemory: serviceInstance.searchMemory.bind(serviceInstance),
  sleepCycle: serviceInstance.sleepCycle.bind(serviceInstance),
  storeMemory: serviceInstance.storeMemory.bind(serviceInstance),
  deleteMemory: serviceInstance.deleteMemory.bind(serviceInstance),
  releaseVesicles: serviceInstance.releaseVesicles.bind(serviceInstance),
  uptakeVesicles: serviceInstance.uptakeVesicles.bind(serviceInstance),
  depositExosome: serviceInstance.depositExosome.bind(serviceInstance),
  absorbExosomes: serviceInstance.absorbExosomes.bind(serviceInstance),
  applyVerifiedBeliefs: serviceInstance.applyVerifiedBeliefs.bind(serviceInstance),
  modifySearch: serviceInstance.applyVerifiedBeliefs.bind(serviceInstance)
});
