'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { usage } = require('./metrics.cjs');

function write(directory, name, value) {
  fs.writeFileSync(path.join(directory, name), JSON.stringify(value, null, 2));
}

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

async function direct(input) {
  const request = { model: input.protocol.model.name, stream: false, format: 'json',
    messages: [{ role: 'user', content: input.item.prompt }],
    options: { temperature: input.protocol.temperature, seed: input.seed,
      num_ctx: input.protocol.contextTokens, num_predict: input.protocol.outputTokens } };
  write(input.directory, 'request.json', request);
  const response = await fetch(input.protocol.endpoint + '/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    signal: AbortSignal.timeout(input.protocol.timeoutMs) });
  const raw = await response.text();
  fs.writeFileSync(path.join(input.directory, 'provider-raw.txt'), raw);
  const body = parse(raw);
  write(input.directory, 'provider.json', { status: response.status, body });
  if (!response.ok || body?.done !== true) throw Error(`Provider response invalid: HTTP ${response.status}`);
  if (body.model !== input.protocol.model.name) throw Error('Provider model mismatch');
  const parsed = parse(body.message?.content);
  const validLabel = ['success', 'failure', 'unresolved'].includes(parsed?.label);
  return { label: validLabel ? parsed.label : 'unresolved', answer: parsed?.answer ?? null,
    rawText: body.message?.content ?? null, cost: cost([usage(body)]) };
}

function cost(records) {
  const complete = records.every(record => record !== null);
  return { complete, providerCalls: records.length,
    inputTokens: complete ? records.reduce((sum, row) => sum + row.inputTokens, 0) : null,
    outputTokens: complete ? records.reduce((sum, row) => sum + row.outputTokens, 0) : null,
    usd: null, electricityMeasured: false };
}

async function proxy(input) {
  const calls = [];
  const server = http.createServer((request, response) => {
    forward({ ...input, request, response, calls }).catch(error => {
      if (!response.headersSent) response.writeHead(502);
      response.end(JSON.stringify({ error: error.message }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { endpoint: `http://127.0.0.1:${server.address().port}/api/chat`, calls,
    close: () => new Promise(resolve => server.close(resolve)) };
}

async function forward(input) {
  if (input.request.method === 'GET') return metadata(input);
  const chunks = [];
  for await (const chunk of input.request) chunks.push(chunk);
  const body = parse(Buffer.concat(chunks).toString('utf8'));
  const number = input.calls.length + 1;
  const record = { number, method: input.request.method, url: input.request.url,
    request: body, usage: null, error: null };
  input.calls.push(record);
  write(input.directory, `call-${number}.json`, record);
  if (body?.model !== input.protocol.model.name) throw Error('Native worker requested another model');
  if (input.request.url !== '/api/chat') throw Error('Unexpected native provider path');
  const response = await fetch(input.protocol.endpoint + '/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(input.protocol.timeoutMs) });
  input.response.writeHead(response.status, { 'Content-Type': response.headers.get('Content-Type') || 'application/json' });
  const received = [];
  for await (const chunk of response.body) {
    received.push(Buffer.from(chunk));
    input.response.write(chunk);
  }
  const raw = Buffer.concat(received).toString('utf8');
  fs.writeFileSync(path.join(input.directory, `call-${number}-raw.txt`), raw);
  const parsed = parse(raw) || raw.trim().split('\n').map(parse).filter(Boolean).at(-1);
  record.status = response.status;
  record.usage = parsed?.done === true ? usage(parsed) : null;
  write(input.directory, `call-${number}.json`, record);
  input.response.end();
}

async function metadata(input) {
  if (!['/api/tags', '/api/version', '/api/ps', '/v1/models'].includes(input.request.url)) {
    throw Error(`Unexpected provider metadata path: ${input.request.url}`);
  }
  const response = await fetch(input.protocol.endpoint + input.request.url,
    { signal: AbortSignal.timeout(10000) });
  const body = await response.text();
  input.response.writeHead(response.status, { 'Content-Type': 'application/json' });
  input.response.end(body);
}

module.exports = { direct, proxy, cost, parse };
