'use strict';

const crypto = require('node:crypto');
const express = require('express');
const fixture = require('./missionProtocolsMorphFixture');

async function create() {
  const ctx = await fixture.create();
  const tokens = {};
  for (const role of ['operator', 'viewer']) {
    tokens[role] = crypto.randomUUID();
    const hash = crypto.createHash('sha256').update(tokens[role]).digest('hex');
    await ctx.db.run('INSERT INTO access_keys(id,key_hash,label,role) VALUES(?,?,?,?)',
      'audit-' + role, hash, 'Audit ' + role, role);
  }
  await ctx.db.run('INSERT INTO project_memberships(principal_id,project_id,role) VALUES(?,?,?)',
    'audit-operator', 'morph-project', 'member');
  const app = express();
  app.use(express.json(), require('../../src/middleware/auth').requireAuthentication);
  app.use(require('../../src/routes/controlPlaneRoutes'));
  const server = await new Promise(resolve => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  const base = `http://127.0.0.1:${server.address().port}/morphogenesis/${ctx.missionId}/resume`;
  return { ...ctx, tokens, async request(options = {}) {
    const response = await fetch(base, { method: 'POST', headers: {
      'content-type': 'application/json', 'x-organization-id': 'morph-org',
      'x-project-id': 'morph-project', ...options.headers
    }, body: JSON.stringify(options.body || {}) });
    return { status: response.status, body: await response.json() };
  }, async close() {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await ctx.close();
  } };
}

module.exports = { create };
