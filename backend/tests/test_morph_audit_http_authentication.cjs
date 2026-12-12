'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphAuditHttp.cjs');

async function main() {
  const ctx = await fixture.create();
  try {
    assert.equal((await ctx.request()).status, 401);
    assert.equal((await ctx.request({ headers: { authorization: 'Bearer invalid' } })).status, 401);
    assert.equal((await ctx.request({ headers: { authorization: 'Bearer ' + ctx.tokens.viewer } })).status, 403);
    const valid = await ctx.request({ headers: { authorization: 'Bearer ' + ctx.tokens.operator } });
    assert.equal(valid.status, 409);
    assert.equal(valid.body.error.code, 'MORPHOGENESIS_RESUME_NOT_REQUIRED');
    console.log('05.01: actual HTTP morphogenesis route authenticates tokens and enforces write permission.');
  } finally { await ctx.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
