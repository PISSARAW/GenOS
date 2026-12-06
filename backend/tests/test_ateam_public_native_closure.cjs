'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const fixture = require('./helpers/realWorkerFixture.cjs');
const identity = require('../src/services/missionIdentityService');
const criterion = 'Compute the sealed arithmetic candidate.';
const candidate = { A: 7, B: 11, C: 3, D: 3, E: 5, N: 99 };
const methodContract = { version: 1, methodId: 'prompt_defined', evaluator: {
  domain: 'product_power_difference', version: 1 }, parameters: {
  premises: { A: 7, B: 11, C: 3, D: 3, E: 5 } } };

function provider() {
  return http.createServer((request, response) => {
    const chunks = [];
    request.on('data', chunk => chunks.push(chunk));
    request.once('end', () => {
      response.setHeader('content-type', 'application/json');
      if (request.url === '/api/tags') return response.end(JSON.stringify({ models: [{ name: 'qwen2.5-coder:7b' }] }));
      const prompt = JSON.parse(Buffer.concat(chunks).toString()).messages.map(message => message.content).join('\n');
      const specialtyAssessment = { niche: prompt.match(/"niche":"([^"]+)"/)[1], inScope: true, evidence: ['mission'] };
      const claims = [{ statement: JSON.stringify(candidate), evidence: ['mission'] }];
      const report = { outcome: 'success', claims, uncertainties: [],
        acceptanceEvaluations: [{ criterion, passed: true, evidenceRefs: ['mission'] }], specialtyAssessment };
      response.end(JSON.stringify({ id: 'controlled-provider', model: 'qwen2.5-coder:7b',
        choices: [{ message: { content: JSON.stringify(report) }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1000, completion_tokens: 100, total_tokens: 1100 } }));
    });
  });
}

async function main() {
  const server = provider();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const value = await fixture.fixture({ 'task.json': JSON.stringify(methodContract.parameters) });
  process.env.GENOS_OLLAMA_ENDPOINT = `http://127.0.0.1:${server.address().port}/v1/chat/completions`;
  process.env.GENOS_OLLAMA_PORT = String(server.address().port);
  const missionId = 'ateam-public-native-closure';
  try {
    const workerAssignments = Object.fromEntries(['analysis_specialist', 'verification_specialist'].map(role =>
      [role, { methodContract, nicheDomain: 'arithmetic' }]));
    const result = await fixture.dispatch(value, { processTimeoutMs: 240000, payload: {
      action: 'dispatch_team', missionId, background: false, project_goal: criterion,
      sub_systems: ['analysis', 'verification'], successCriteria: [criterion], methodContract, workerAssignments,
      execution_budget: undefined, executionBudget: { tokens: 32000, costUsd: 1, latencyMs: 180000 },
      timeoutMs: 180000
    } });
    assert.equal(result.code, 0, result.stdout + result.stderr);
    const output = JSON.parse(result.stdout.trim().split('\n').at(-1));
    assert.equal(output.aTeam.completionContract.missionId, missionId);
    assert.equal(output.aTeam.completionContract.success, true);
    assert.equal(output.aTeam.lifecycle.status, 'completed');
    assert.equal((await identity.get(value.db, missionId)).status, 'completed');
    const rows = await value.db.all('SELECT receipt_json FROM biological_worker_receipts WHERE mission_id=?', missionId);
    assert.equal(rows.length, 2);
    assert.ok(rows.every(row => JSON.parse(row.receipt_json).semanticVerification.accepted === true));
    const episodes = await value.db.all('SELECT status FROM mission_episodes WHERE mission_id=?', missionId);
    assert.ok(episodes.every(episode => episode.status === 'completed'));
    await assert.rejects(identity.attachOrchestrator(value.db, { missionId, agentId: 'mcp_orchestrator_real_test' }),
      { code: 'MISSION_TERMINAL' });
    console.log('Controlled loopback provider: native worker proofs, real mission identity, homeostasis and A-Team lifecycle closure: PASS');
  } catch (error) {
    if (process.env.GENOS_TEST_FAILURE_ARCHIVE) {
      await require('node:fs/promises').cp(value.root, process.env.GENOS_TEST_FAILURE_ARCHIVE, { recursive: true });
    }
    throw error;
  } finally {
    delete process.env.GENOS_OLLAMA_ENDPOINT; delete process.env.GENOS_OLLAMA_PORT;
    await new Promise(resolve => server.close(resolve)); await fixture.close(value);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
