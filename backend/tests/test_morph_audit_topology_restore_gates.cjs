'use strict';
const assert = require('node:assert/strict');
const { installTopologyPlugins, PLUGIN_TOPOLOGIES } = require('../src/services/morphogenesis/runtime/topologyPlugins');

async function main() {
  const ports = new Map();
  installTopologyPlugins({ registerTopology: (name, port) => ports.set(name, port) });
  assert.equal(ports.size, PLUGIN_TOPOLOGIES.length);
  for (const [name, port] of ports) {
    assert.equal(port.qualified('restore'), false, name);
    await assert.rejects(port.morphogenesis('restore', { snapshotId: 'unqualified-snapshot' }),
      { code: 'TOPOLOGY_MORPHOGENESIS_CAPABILITY_UNQUALIFIED' });
  }
  console.log('13.04: all eight default ports refuse unqualified restoration; this proves refusal, not specialized restoration support.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
