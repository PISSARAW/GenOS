'use strict';

const router = require('express').Router();
const database = require('../db');
const { requirePermission } = require('../middleware/auth');
const { requireTenantScope } = require('../middleware/tenant');
const policy = require('../services/guardianship/policy');
const requests = require('../services/guardianship/requests');
const { routeRateLimit } = require('../middleware/routeRateLimit');

router.use(routeRateLimit, requirePermission('read'), requireTenantScope({ write: true }));
router.use((req, res, next) => {
  if (!req.tenant) return res.status(400).json({ error: { code: 'TENANT_SCOPE_REQUIRED' } });
  next();
});
function handle(operation) {
  return async (req, res, next) => {
    try {
      const db = await database.getDatabase();
      const input = { ...req.body, db, principal: req.user, scope: req.tenant,
        operationId: req.params.operationId, id: req.params.id || req.body?.id };
      res.json(await operation(input));
    } catch (error) {
      if (!error.code?.startsWith('GUARDIAN_')) return next(error);
      const status = error.code.includes('FORBIDDEN') ? 403 : error.status || 409;
      res.status(status).json({ error: { code: error.code, message: error.message } });
    }
  };
}
router.post('/', requirePermission('security:manage'), handle(policy.installPolicy));
router.post('/:id/lifecycle', requirePermission('security:manage'), handle(policy.changePolicy));
router.get('/requests', handle(requests.listRequests));
router.get('/requests/:operationId', handle(requests.readRequest));
router.post('/requests/:operationId/decision', handle(requests.decideRequest));

module.exports = router;
