'use strict';

function waveSize(context) {
  const size = context.request?.workerConcurrency ?? 2;
  if (!Number.isSafeInteger(size) || size < 1 || size > 2) {
    throw Object.assign(new Error('Biological workerConcurrency must be 1 or 2.'),
      { code: 'BIOLOGICAL_WORKER_CONCURRENCY_INVALID' });
  }
  return size;
}

module.exports = { waveSize };
