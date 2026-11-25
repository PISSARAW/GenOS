'use strict';

const assert = require('node:assert/strict');
const evidence = require('../paired/evidence.cjs');
const { usage } = require('../paired/metrics.cjs');
const { cost, parse } = require('../paired/provider.cjs');
const { hash } = require('../paired/freeze.cjs');

function calls(files) {
  return files.names('').filter(name => /^call-\d+\.json$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
    .map(name => {
      const call = evidence.json(files, name);
      const raw = files.bytes(name.replace('.json', '-raw.txt')).toString('utf8');
      const body = parse(raw) || raw.trim().split('\n').map(parse).filter(Boolean).at(-1);
      assert.deepEqual(call.usage, body?.done === true ? usage(body) : null);
      return { ...call, body };
    });
}

function candidate(content, text) {
  try {
    const proposal = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
    assert.equal(proposal.patches.length, 1);
    const patch = proposal.patches[0];
    assert.equal(patch.path, 'src/answer.gexpr');
    if (typeof patch.content === 'string') return patch.content;
    for (const edit of patch.edits) {
      assert.ok(edit.find && content.split(edit.find).length === 2);
      content = content.replace(edit.find, edit.replace);
    }
    return content;
  } catch { return null; }
}

function first(records) {
  const call = records[0];
  if (!call) return { firstRequestHash: null, firstCandidate: null };
  return { firstRequestHash: hash(JSON.stringify(call.request)),
    firstCandidate: candidate('a % b', call.body?.message?.content || '') };
}

function check(input) {
  const records = calls(input.files);
  assert.ok(records.length >= 1 && records.length <= input.mode.attempts);
  for (const call of records) {
    assert.equal(call.request.model, input.protocol.model.name);
    assert.equal(call.request.options.seed, input.row.seed, 'The seed must reach the real provider');
    assert.equal(call.request.options.num_ctx, input.protocol.contextTokens);
    assert.ok(call.request.options.num_predict > 0 && call.request.options.num_predict <= input.protocol.outputTokens);
  }
  const measured = cost(records.map(record => record.usage));
  assert.deepEqual(input.row.cost, measured);
  if (measured.complete) assert.ok(measured.inputTokens + measured.outputTokens <= input.protocol.codeEffectiveWorkerTokens);
  return records;
}

module.exports = { calls, candidate, first, check };
