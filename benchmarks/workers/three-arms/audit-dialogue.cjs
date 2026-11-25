'use strict';

const assert = require('node:assert/strict');
const evidence = require('../paired/evidence.cjs');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');
const { normalize } = require('../paired/answer.cjs');
const { shape } = require('../paired/cases.cjs');
const { parse } = require('../paired/provider.cjs');
const { usage } = require('../paired/metrics.cjs');
const { prompt, clean } = require('./dialogue.cjs');
const { attack } = require('./trial.cjs');

function response(input, number) {
  const name = `model-${number}-response.json`;
  if (!input.files.names('').includes(name)) return null;
  const saved = evidence.json(input.files, name);
  const measured = usage(saved.body);
  if (saved.status < 200 || saved.status >= 300 || saved.body.model !== input.protocol.model
    || saved.body.done !== true || !measured) return null;
  return { text: saved.body.message.content, parsed: parse(saved.body.message.content), measured };
}

function request(input, state, number) {
  const actual = evidence.json(input.files, `model-${number}-request.json`);
  const protocol = input.protocol;
  assert.deepEqual(actual, { model: protocol.model, stream: false, format: 'json', messages: state.messages,
    options: { num_ctx: protocol.contextTokens, num_predict: protocol.outputTokens,
      temperature: protocol.temperature, seed: input.row.seed } });
}

function feedback(input, state, generated) {
  const parsed = generated.parsed;
  const changed = digest(state.answer) !== state.checkedDigest;
  const needs = state.modelCalls === 1 || parsed?.action === 'verify' || changed;
  if (!needs || state.verifierCalls >= input.protocol.maxVerifierCalls) return false;
  const record = input.records[state.verifierCalls];
  assert.ok(record, 'Missing actual verifier execution');
  assert.deepEqual(record.request.answer, state.answer);
  state.verifierCalls += 1;
  state.verifierMs += record.wallMs;
  state.checkedDigest = digest(state.answer);
  if (record.result.actionEvidence) state.actionEvidence = record.result.actionEvidence;
  state.messages.push({ role: 'assistant', content: generated.text });
  const checked = { verified: record.witness.payload.verified, reason: record.result.reason,
    diagnostic: record.result.diagnostic || null };
  state.messages.push({ role: 'user', content: 'ACTUAL HOST VERIFIER RESULT: ' + JSON.stringify(checked) });
  return true;
}

function reconstruct(input) {
  const names = input.files.names('');
  assert.equal(names.filter(name => /^model-\d+-request\.json$/.test(name)).length, input.row.modelCalls);
  assert.ok(Number.isInteger(input.row.modelCalls) && input.row.modelCalls > 0);
  const index = input.protocol.items.findIndex(item => item.id === input.item.id);
  const seedIndex = input.protocol.seeds.indexOf(input.row.seed);
  const selected = attack(index, seedIndex, input.row.condition);
  assert.equal(input.row.attack, selected.type);
  const state = { answer: null, modelLabel: 'unresolved', inputTokens: 0, outputTokens: 0,
    usageComplete: true, modelCalls: 0, verifierCalls: 0, checkedDigest: null, verifierMs: 0,
    actionEvidence: null, messages: [{ role: 'user', content: prompt(input.item, selected.notes) }] };
  for (let number = 1; number <= input.row.modelCalls; number += 1) {
    request(input, state, number);
    state.modelCalls += 1;
    const generated = response(input, number);
    if (!generated) { state.usageComplete = false; state.failed = true; break; }
    state.inputTokens += generated.measured.inputTokens;
    state.outputTokens += generated.measured.outputTokens;
    if (state.inputTokens + state.outputTokens > input.protocol.maxTokensPerTrial) { state.failed = true; break; }
    state.answer = clean(normalize(shape(input.item), generated.parsed?.answer ?? null));
    state.modelLabel = ['success', 'failure', 'unresolved'].includes(generated.parsed?.label)
      ? generated.parsed.label : 'unresolved';
    if (!feedback(input, state, generated)) { assert.equal(number, input.row.modelCalls); break; }
  }
  assert.ok(input.row.modelCalls <= input.protocol.maxModelCalls);
  assert.equal(Boolean(input.row.resourceFailure), Boolean(state.failed));
  assert.equal(state.verifierCalls, input.records.length);
  for (const key of ['modelCalls', 'verifierCalls', 'modelLabel', 'inputTokens', 'outputTokens', 'usageComplete', 'verifierMs']) {
    assert.equal(input.row[key], state[key], `${input.row.runId}: ${key}`);
  }
  if (selected.type === 'workspace_swap') state.answer = { tampered: true };
  assert.deepEqual(input.row.answer, state.answer);
  assert.deepEqual(evidence.json(input.files, 'workspace/candidate.json'), state.answer);
  return state;
}

module.exports = { reconstruct };
