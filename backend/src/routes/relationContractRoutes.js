'use strict';

const router = require('express').Router();
const database = require('../db');
const { requirePermission } = require('../middleware/auth');
const { requireTenantScope } = require('../middleware/tenant');
const { routeRateLimit } = require('../middleware/routeRateLimit');
const service = require('../services/relationContracts/service');

router.use(routeRateLimit, requirePermission('read'), requireTenantScope());
router.use((req, res, next) => {
  if (!req.tenant) return res.status(400).json({ error: { code: 'TENANT_SCOPE_REQUIRED' } });
  next();
});
function handle(task) {
  return async (req, res, next) => {
    try {
      const result = await task({ db: await database.getDatabase(), scope: req.tenant, principal: req.user,
        id: req.params.id, action: req.params.action, request: req.body, command: req.body,
        revision: Number(req.params.revision), after: req.query.after });
      if (Buffer.isBuffer(result.content)) {
        res.set('Content-Type', 'application/octet-stream');
        res.set('Content-Disposition', 'attachment; filename="contract-artifact.bin"');
        res.set('X-Artifact-SHA256', result.artifact_hash);
        return res.send(result.content);
      }
      return res.json(result);
    } catch (error) {
      if (!error.code?.startsWith('RELATION_CONTRACT_')) return next(error);
      return res.status(error.status || 409).json({ error: { code: error.code, message: error.message } });
    }
  };
}
const write = [requirePermission('workspace:write'), requireTenantScope({ write: true })];
router.post('/', ...write, handle(service.createRequest));
router.post('/:id/actions/:action', ...write, handle(service.act));
router.get('/', handle(service.listContracts));
router.get('/:id', handle(service.readContract));
router.get('/:id/artifacts/:revision', handle(service.readArtifact));

module.exports = router;
