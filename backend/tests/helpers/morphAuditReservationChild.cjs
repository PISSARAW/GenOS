'use strict';
process.once('message', async request => {
  const db = require('./biologyDatabase').openDatabase(request.filename);
  try {
    const reservation = await require('../../src/services/modelBudgetReservationService').reserve({ db,
      ctx: { organizationId: 'morph-org', projectId: 'morph-project',
        budgetReservationId: 'concurrent-audit', budgetMaxTokens: 100, maxCostUsd: 1 },
      attempt: { id: request.id, actionId: 'same-action' }, tokens: 80, costUsd: 0.1 });
    process.send({ granted: true, id: reservation.id });
  } catch (error) { process.send({ granted: false, code: error.code }); }
  finally { await db.close(); process.disconnect(); }
});
