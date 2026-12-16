'use strict';

const routeService = require('../../bin/codex-experimental-route.cjs');
const store = require('../../src/services/experimentalBudgetStore');
const { randomUUID } = require('node:crypto');
let raw = '';
process.stdin.on('data', chunk => { raw += chunk; });
process.stdin.on('end', async () => {
  let route;
  try {
    const mission = JSON.parse(raw);
    route = await routeService.open(mission);
    const id = randomUUID();
    await store.reserve(route.db, { id, scopeId: route.scope.id,
      agentId: mission.agentId, tokens: route.budget.tokens });
    process.stdout.write(JSON.stringify({ status: 'reserved', id }));
  } catch (error) {
    process.stdout.write(JSON.stringify({ status: 'refused', code: error.code }));
  } finally { if (route) await route.db.close(); }
});
