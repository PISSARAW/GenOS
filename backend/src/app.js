/**
 * GenOS Express Application Setup
 * Modular middleware pipeline and route configuration.
 */

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

// Security & Error Middlewares
const { securityHeaders, originCheck, csrfCheck, xssSanitizer, ALLOWED_ORIGINS } = require('./middleware/security');
const { requireAuthentication } = require('./middleware/auth');
const { idempotencyMiddleware } = require('./middleware/idempotency');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { routeRateLimit } = require('./middleware/routeRateLimit');

// Route Modules
const authRoutes = require('./routes/authRoutes');
const configRoutes = require('./routes/configRoutes');
const deployRoutes = require('./routes/deployRoutes');
const telemetryRoutes = require('./routes/telemetryRoutes');
const commandRoutes = require('./routes/commandRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');
const experimentRoutes = require('./routes/experimentRoutes');
const lineageRoutes = require('./routes/lineageRoutes');
const trajectoryRoutes = require('./routes/trajectoryRoutes');
const swarmRoutes = require('./routes/swarmRoutes');
const mcpRoutes = require('./routes/mcpRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const securityRoutes = require('./routes/securityRoutes');
const cyberCorpActionRoutes = require('./routes/cyberCorpActionRoutes');
const arenaRoutes = require('./routes/arenaRoutes');
const resilienceRoutes = require('./routes/resilienceRoutes');
const memoryRoutes = require('./routes/memoryRoutes');
const platformRoutes = require('./routes/platformRoutes');
const evaluationRoutes = require('./routes/evaluationRoutes');
const complianceRoutes = require('./routes/complianceRoutes');
const ideRoutes = require('./routes/ideRoutes');
const schemaRoutes = require('./routes/schemaRoutes');
const strategyRoutes = require('./routes/strategyRoutes');
const workflowRoutes = require('./routes/workflowRoutes');
const methodContractRoutes = require('./routes/methodContractRoutes');
const chargebackRoutes = require('./routes/chargebackRoutes');
const atomicRollbackRoutes = require('./routes/atomicRollbackRoutes');
const orchestrationRoutes = require('./routes/orchestrationRoutes');
const promptRoutes = require('./routes/promptRoutes');
const traceRoutes = require('./routes/traceRoutes');
const evalRoutes = require('./routes/evalRoutes');
const ragRoutes = require('./routes/ragRoutes');
const integrationRoutes = require('./routes/integrationRoutes');
const releaseRoutes = require('./routes/releaseRoutes');
const controlPlaneRoutes = require('./routes/controlPlaneRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const secretRoutes = require('./routes/secretRoutes');
const iamPolicyRoutes = require('./routes/iamPolicyRoutes');
const ssoRoutes = require('./routes/ssoRoutes');
const pluginRoutes = require('./routes/pluginRoutes');
const registryRoutes = require('./routes/registryRoutes');
const frameworkRoutes = require('./routes/frameworkRoutes');
const productProofRoutes = require('./routes/productProofRoutes');
const rustBridgeRoutes = require('./routes/rustBridgeRoutes');
const daemonRoutes = require('./routes/daemonRoutes');
const missionResourceRoutes = require('./routes/missionResourceRoutes');
const chaosRoutes = require('./routes/chaosRoutes');
const genomeRoutes = require('./routes/genomeRoutes');
const healthController = require('./controllers/healthController');
const fossilRoutes = require('./routes/fossilRoutes');
const qdProxyRoutes = require('./routes/qdProxyRoutes');
const signalReceptorRoutes = require('./routes/signalReceptorRoutes');
const signalCognitiveRoutes = require('./routes/signalCognitiveRoutes');
const signalDeliveryRoutes = require('./routes/signalDeliveryRoutes');
const actionGenomeRoutes = require('./routes/actionGenomeRoutes');
const capabilityInheritanceRoutes = require('./routes/capabilityInheritanceRoutes');

const SAFE_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

function safeRequestId(value, prefix) {
  const candidate = typeof value === 'string' ? value.trim() : '';
  if (SAFE_ID_PATTERN.test(candidate)) return candidate;
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

function createApp() {
  const app = express();

  // 0. Phantom Context Tracing (AsyncLocalStorage)
  const { asyncLocalStorage } = require('./services/asyncContext');
  app.use((req, res, next) => {
      const traceId = safeRequestId(req.headers['x-trace-id'], 'trace');
      const requestId = safeRequestId(req.id || req.headers['x-request-id'], 'req');
      req.id = requestId;
      res.setHeader('X-Request-Id', requestId);
      res.setHeader('X-Trace-Id', traceId);
      asyncLocalStorage.run(new Map([['traceId', traceId], ['requestId', requestId]]), () => {
          next();
      });
  });

  // Container/orchestrator probes are intentionally public and cheap. The
  // dependency-aware probes still verify the SQLite store before reporting
  // readiness, while liveness only answers whether the event loop responds.
  app.get('/healthz', routeRateLimit, healthController.getLiveness);
  app.get('/readyz', routeRateLimit, healthController.getReadiness);
  app.get('/livez', routeRateLimit, healthController.getStartup);

  // 1. CORS Configuration
  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        const err = new Error('Cross-Origin Request Blocked by GenOS Security Policy');
        err.status = 403;
        err.code = 'FORBIDDEN_ORIGIN';
        callback(err);
      }
    },
    credentials: true
  }));

  // 2. Request Parsing & Security Headers
  // Auth endpoints parse untrusted login bodies: enforce a strict 100kb
  // ceiling before the generous global parser runs (body-parser skips when
  // req._body is already set, so /api/auth stays capped at 100kb).
  app.use('/api/auth', express.json({ limit: '100kb' }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));
  app.use(securityHeaders);
  app.use(originCheck);
  app.use(csrfCheck);
  app.use(xssSanitizer);

  // Only static client assets are public; all runtime reads still use the API gate.
  app.use('/studio', express.static(require('path').resolve(__dirname, '../../integrations/studio'), {
    dotfiles: 'deny', index: 'index.html', redirect: true
  }));

  // 3. Global authentication gate. No API surface is reachable without a
  // valid access key or session except the explicitly public probes and the
  // login/SSO/CSRF-issuance endpoints. Per-route permission checks apply on
  // top of this gate.
  app.use(requireAuthentication);
  app.use(require('./services/studioLifecycleService').admission);

  // 3b. Idempotency: dedupes retries sharing a key and replays the stored
  // response. Opt-in per request (header or mission identity); required=false
  // preserves existing clients. The middleware claims the key atomically
  // before the handler runs so concurrent duplicates get 409 or a replay.
  app.use(idempotencyMiddleware());

  // 3. Mount Modular API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/workflows', workflowRoutes);
  app.use('/api/prompts', promptRoutes);
  app.use('/api/traces', traceRoutes);
  app.use('/api/evals', evalRoutes);
  app.use('/api/rag', ragRoutes);
  app.use('/api/integrations', integrationRoutes);
  app.use('/api/releases', releaseRoutes);
  app.use('/api/control-plane', controlPlaneRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/secrets', secretRoutes);
  app.use('/api/iam/policies', iamPolicyRoutes);
  app.use('/api/sso', ssoRoutes);
  app.use('/api/plugins', pluginRoutes);
  app.use('/api/registry', registryRoutes);
  app.use('/api/gci/v1', capabilityInheritanceRoutes);
  app.use('/api/signals', signalCognitiveRoutes);
  app.use('/api/signals', signalDeliveryRoutes);
  app.use('/api/guardianships', require('./routes/guardianRoutes'));
  app.use('/api/relation-contracts', require('./routes/relationContractRoutes'));
  app.use('/api/relation-reviews', require('./routes/relationReviewRoutes'));
  app.use('/api/signals', signalReceptorRoutes);
  app.use('/api/frameworks', frameworkRoutes);
  app.use('/api/product-proofs', productProofRoutes);
  app.use('/api/studio', require('./routes/studioGenosRoutes').router);
  app.use('/api/rust', rustBridgeRoutes);
  app.use('/api/experiments', experimentRoutes);
  app.use('/api/trajectories', trajectoryRoutes);
  app.use('/api/swarm', swarmRoutes);
  app.use('/api/arena', arenaRoutes);
  app.use('/api/resilience', resilienceRoutes);
  app.use('/api/memory', memoryRoutes);
  app.use('/api', platformRoutes);
  app.use('/api/evaluation', evaluationRoutes);
  app.use('/api/compliance', complianceRoutes);
  app.use('/api/ide', ideRoutes);
  app.use('/api/strategies', strategyRoutes);
  app.use('/api/method-contracts', methodContractRoutes);
  app.use('/api/chargeback', chargebackRoutes);
  app.use('/api/atomic-rollback', atomicRollbackRoutes);
  app.use('/api/orchestration', orchestrationRoutes);
  app.use('/api/daemon', daemonRoutes);
  app.use('/api', missionResourceRoutes);
  app.use('/api/chaos', chaosRoutes);
  app.use('/api', schemaRoutes);

  // Root /api scoped route aggregators
  app.use('/api', configRoutes);
  app.use('/api', deployRoutes);
  app.use('/api', telemetryRoutes);
  app.use('/api', commandRoutes);
  app.use('/api', lineageRoutes);
  app.use('/api', genomeRoutes);
  app.use('/api', mcpRoutes);
  app.use('/api/fossils', fossilRoutes);
  app.use('/api/qd', qdProxyRoutes);
  app.use('/api', incidentRoutes);
  app.use('/api', securityRoutes);
  app.use('/api/security/cybercorp', cyberCorpActionRoutes);
  app.use('/api', actionGenomeRoutes);

  // 4. Error Handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };


