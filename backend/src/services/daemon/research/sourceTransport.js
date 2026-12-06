'use strict';

const https = require('node:https');
const { createHash } = require('node:crypto');
const { resolvePublicWebhookTarget } = require('../../webhookService');

function validateUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('research-url-invalid');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || (url.port && url.port !== '443')) throw new Error('research-url-not-public-https');
  return url.href;
}

async function readSource(input) {
  const url = validateUrl(input.url);
  if (Date.now() >= input.expiresAt) throw new Error('research-lease-expired');
  const target = await resolvePublicWebhookTarget(url);
  return readPinned(target, input);
}

function readPinned(target, input) {
  return new Promise((resolve, reject) => {
    if (Date.now() >= input.expiresAt) { reject(new Error('research-lease-expired')); return; }
    const request = https.get({ hostname: target.hostname, port: target.port, path: target.path,
      servername: target.hostname, headers: { accept: 'text/plain, application/json, text/html', 'accept-encoding': 'identity' },
      lookup: (host, options, callback) => options?.all
        ? callback(null, [{ address: target.address, family: target.family }]) : callback(null, target.address, target.family),
      signal: AbortSignal.timeout(Math.max(1, Math.min(15000, input.expiresAt - Date.now()))) }, response => {
      if (response.statusCode !== 200) { response.destroy(); reject(new Error('research-http-status-' + response.statusCode)); return; }
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > input.maxBytes) response.destroy(new Error('research-source-budget-exceeded'));
        else chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => resolve(Buffer.concat(chunks)));
    });
    request.on('error', reject);
  });
}

function observe(bytes, input) {
  const matched = input.mode === 'verify' ? bytes.toString('utf8').includes(input.needle)
    : bytes.indexOf(Buffer.from(input.needle, 'utf8')) >= 0;
  return { url: input.url, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length,
    matched, excerpt: matched ? input.needle : null, observedAt: new Date().toISOString() };
}

async function collect(job, transport = readSource) {
  const observations = [];
  for (const url of job.sources) {
    if (Date.now() >= job.expiresAt) throw new Error('research-lease-expired');
    const input = { ...job, url };
    const bytes = await transport(input);
    if (!Buffer.isBuffer(bytes) || bytes.length > job.maxBytes) throw new Error('research-source-budget-exceeded');
    observations.push(observe(bytes, input));
  }
  return { jobId: job.id, phase: job.mode, observations, requestsUsed: observations.length,
    bytesUsed: observations.reduce((total, source) => total + source.bytes, 0) };
}

module.exports = { validateUrl, collect, readSource };
