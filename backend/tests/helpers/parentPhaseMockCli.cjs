'use strict';

const fs = require('node:fs');

function run() {
  let prompt = '';
  process.stdin.on('data', chunk => { prompt += chunk; });
  process.stdin.on('end', () => {
    const policy = JSON.parse(fs.readFileSync(process.env.GENOS_CODEX_WORKER_POLICY, 'utf8'));
    const method = policy.mission.methodContract;
    if (method.evaluator.revision === 1 && !prompt.includes('PARENT_PHASE_FEEDBACK')) {
      throw new Error('Second phase did not receive parent feedback.');
    }
    const action = { operation: 'final', candidate: null, reason: 'Deterministic transport fixture, no chess proof.' };
    const claims = [{ statement: JSON.stringify({ laplace: action }), evidence: ['mission'] }];
    const report = { outcome: 'success', claims, childSummaries: [], uncertainties: ['No model was called.'],
      workerArtifact: { type: 'dossier', content: { claims, childSummaries: [] },
        provenance: { sourceRefs: ['mission'], methodContract: method } } };
    const events = [{ type: 'turn.started' },
      { type: 'item.completed', item: { type: 'agent_message', text: JSON.stringify(report) } },
      { type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 30 } }];
    for (const event of events) process.stdout.write(JSON.stringify(event) + '\n');
  });
}

if (process.argv.includes('app-server')) require('./parentBatchHookFixture.cjs').run();
else run();
