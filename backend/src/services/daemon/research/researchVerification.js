'use strict';

function validateReceipt(receipt, job) {
  if (receipt.jobId !== job.id || receipt.phase !== job.mode || receipt.observations?.length !== job.sources.length) throw new Error('research-worker-binding-invalid');
  let bytes = 0;
  for (const [index, source] of receipt.observations.entries()) {
    validateSource(source, { ...job, url: job.sources[index] });
    bytes += source.bytes;
  }
  if (receipt.requestsUsed !== job.sources.length || receipt.bytesUsed !== bytes) throw new Error('research-worker-budget-invalid');
}

function validateSource(source, job) {
  if (source.url !== job.url || !/^[a-f0-9]{64}$/.test(source.sha256) || typeof source.matched !== 'boolean') throw new Error('research-source-receipt-invalid');
  if (!Number.isSafeInteger(source.bytes) || source.bytes < 0 || source.bytes > job.maxBytes) throw new Error('research-source-budget-invalid');
  if (source.excerpt !== (source.matched ? job.needle : null)) throw new Error('research-source-excerpt-invalid');
}

function distinctProcesses(primary, checked) {
  if (!Number.isSafeInteger(primary.processId) || !Number.isSafeInteger(checked.processId)
    || primary.processId <= 0 || checked.processId <= 0
    || primary.processId === checked.processId) throw new Error('research-distinct-processes-required');
}

function compare(primary, verification) {
  const stale = primary.observations.some((source, index) => source.sha256 !== verification.observations[index].sha256
    || source.matched !== verification.observations[index].matched);
  if (stale) return 'SOURCE_CHANGED';
  const hits = primary.observations.filter(source => source.matched).length;
  if (hits === 0) return 'INSUFFICIENT';
  return hits === primary.observations.length ? 'SOURCED' : 'CONTESTED';
}

module.exports = { validateReceipt, compare, distinctProcesses };
