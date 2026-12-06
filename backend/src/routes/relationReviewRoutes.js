'use strict';

const router = require('express').Router();
const database = require('../db');
const { requirePermission } = require('../middleware/auth');
const { requireTenantScope } = require('../middleware/tenant');
const { routeRateLimit } = require('../middleware/routeRateLimit');
const service = require('../services/relationReviews/service');
router.use(routeRateLimit, requirePermission('read'), requireTenantScope());
router.use((req, res, next) => {
  if (!req.tenant) return res.status(400).json({ error: { code: 'TENANT_SCOPE_REQUIRED' } });
  next();
});
function handle(task) {
  return async (req, res, next) => {
    try {
      const scope = { organizationId: req.tenant.organizationId, projectId: req.tenant.projectId };
      return res.json(await task({ db: await database.getDatabase(), scope, principal: req.user,
        id: req.params.id, action: req.params.action, request: req.body, command: req.body,
        revision: Number(req.params.revision), after: req.query.after }));
    } catch (error) {
      if (!error.code?.startsWith('RELATION_REVIEW_')) return next(error);
      return res.status(error.status || 409).json({ error: { code: error.code, message: error.message } });
    }
  };
}
const write = [requirePermission('workspace:write'), requireTenantScope({ write: true })];
router.post('/', ...write, handle(service.createRequest));
router.post('/:id/actions/:action', ...write, handle(service.act));
router.get('/', handle(service.list));
router.get('/:id', handle(service.read));
router.get('/:id/sources/:revision', handle(service.source));
router.get('/:id/counterexamples/:revision', handle(service.recipe));
module.exports = router;
