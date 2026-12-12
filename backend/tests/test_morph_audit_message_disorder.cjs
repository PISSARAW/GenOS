'use strict';
const assert = require('node:assert/strict');
const fixture = require('./helpers/morphCoordinatorFixture');

async function main() {
  const runtime = fixture.runtime();
  try {
    await fixture.prepare(runtime, 'prepared');
    const participants = [...runtime.state('transition-1').plan.participants].reverse();
    assert.ok(participants.length > 1);
    const delayed = fixture.ready(runtime, participants[0]);
    const first = await runtime.apply(delayed);
    assert.deepEqual(await runtime.apply(delayed), first);
    assert.equal(runtime.state('transition-1').status, 'prepared');
    await assert.rejects(runtime.apply(fixture.next(runtime, 'COMMIT')));
    for (const participant of participants.slice(1)) await runtime.apply(fixture.ready(runtime, participant));
    assert.equal(runtime.state('transition-1').status, 'ready');
    assert.deepEqual(await runtime.apply(delayed), first);
    await runtime.apply(fixture.next(runtime, 'COMMIT'));
    assert.equal(runtime.history().filter(event => event.message.type === 'COMMIT').length, 1);
    console.log('12.04: reverse READY ordering, duplicate and withheld delivery preserve quorum and one commit. In-process transport model.');
  } finally { runtime.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
