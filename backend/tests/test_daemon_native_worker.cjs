'use strict';

const assert = require('node:assert/strict');
const { runIsolated, assertPromoted } = require('./test_worker_compliance_native_missions');

const mission = runIsolated('resident_daemon');
assertPromoted(mission);
assert.equal(mission.result.nativeExecution, true);
assert.equal(mission.result.kind, 'resident_daemon');
console.log('Resident daemon native mission, persisted artifact and two independent monitor oracles: PASS');
