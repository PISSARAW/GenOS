'use strict';

const assert = require('node:assert/strict');
const fixture = require('./helpers/realWorkerFixture.cjs');

async function main() {
  const world = await fixture.fixture({ 'input.txt': 'Numeric telemetry budget regression.' });
  const telemetry = require('../src/services/telemetryObserver');
  try {
    const source = { budget: { defaultTokens: 32768, maxTokens: 32768,
      workerTokenLimit: 20000, maxAggregateChildTokens: 10000 },
      connection: { token: 'fixture-secret', apiToken: 12345, apiKey: 'fixture-key', password: 'fixture-password' },
      credentials: { opaque: 'fixture-secret' },
      untrusted: [{ defaultTokens: '32768' }, { maxTokens: -1 }, { workerTokenLimit: 1.5 },
        { maxAggregateChildTokens: Number.MAX_SAFE_INTEGER + 1 }, { defaultTokens: { secret: 'fixture-secret' } }] };
    const original = structuredClone(source);
    const event = telemetry.emitEvent({ eventType: 'AGENT_STEP', action: 'NUMERIC_BUDGET_TEST', payload: source });
    assert.deepEqual(event.payload.budget, original.budget);
    assert.deepEqual(source, original, 'observability must not mutate the source event');
    for (const value of Object.values(event.payload.connection)) assert.equal(value, '[REDACTED]');
    assert.equal(event.payload.credentials, '[REDACTED]');
    for (const value of event.payload.untrusted) assert.equal(Object.values(value)[0], '[REDACTED]');
    assert.equal((await telemetry.flush(10000)).flushed, true);
    const stored = await world.db.get('SELECT payload_json FROM telemetry_events WHERE event_id=?', event.id);
    assert(stored, 'the real persistence path must retain the event');
    const payload = JSON.parse(stored.payload_json);
    assert.deepEqual(payload.budget, original.budget);
    assert(!stored.payload_json.includes('fixture-secret'));
    assert(!stored.payload_json.includes('fixture-key'));
    console.log('Telemetry numeric budgets survive nested persistence; strings, invalid counters and credentials remain masked.');
  } finally {
    await require('../src/services/garageRuntimeService').stop(world.db);
    await telemetry.flush(10000);
    await fixture.close(world);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
