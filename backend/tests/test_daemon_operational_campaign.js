'use strict';

const assert = require('node:assert/strict');
const campaign = require('../src/services/daemon/evaluation/operationalCampaign');

const base = { failures: [], hostErrors: 0, finalHealthy: true, elapsedMs: 1800000,
  requiredDurationMs: 1800000, restartRecovered: true };
assert.equal(campaign.verdict(base), 'QUALIFIED_BOUNDED');
assert.equal(campaign.verdict({ ...base, elapsedMs: 1000 }), 'INCOMPLETE');
assert.equal(campaign.verdict({ ...base, requiredDurationMs: 1000 }), 'SMOKE_ONLY');
assert.equal(campaign.verdict({ ...base, failures: [{ unhealthy: true }] }), 'FAILED');
assert.equal(campaign.verdict({ ...base, restartRecovered: false }), 'INCOMPLETE');
assert.equal(campaign.verdict({ ...base, hostErrors: 1 }), 'FAILED');
assert.throws(() => campaign.validate({ projects: [], durationMs: 1800000, intervalMs: 10000 }));
console.log('Operational campaign refuses incomplete duration, missing recovery and unhealthy samples; short tests remain smoke-only.');

async function smoke() {
  const { fixture, closeFixture } = require('./helpers/daemonCompletionFixture');
  const { execFileSync } = require('node:child_process');
  const value = await fixture();
  const git = args => execFileSync('git', ['-C', value.root, ...args], { stdio: 'ignore', windowsHide: true });
  try {
    git(['init']);
    git(['config', 'user.name', 'Campaign fixture']);
    git(['config', 'user.email', 'campaign@example.invalid']);
    git(['add', '.']);
    git(['commit', '-m', 'fixture']);
    const result = await campaign.run({ durationMs: 10000, intervalMs: 1000,
      projects: [{ name: 'smoke', rootPath: value.root, scopePath: '/' }] });
    assert.equal(result.report.status, 'SMOKE_ONLY', JSON.stringify(result.report));
    assert.ok(result.report.samples.some(row => row.healthy && row.fresh));
    assert.equal(result.report.promotionAllowed, false);
  } finally { await closeFixture(value); }
}

smoke().catch(error => { console.error(error); process.exitCode = 1; });
