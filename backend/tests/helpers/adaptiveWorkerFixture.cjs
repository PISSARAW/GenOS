'use strict';

function method(targetMakespan = 6) {
  const procedure = { version: 1, methodId: 'lpt', parameters: { machines: 2,
    jobs: [3, 3, 2, 2, 2].map((duration, index) => ({ id: `job-${index}`, duration })) } };
  return { version: 1, methodId: 'adapt_procedure', parameters: { targetMakespan,
    trials: [{ strategy: 'controlled_probe', procedure }, { strategy: 'bounded_search', procedure }] } };
}

module.exports = { method };
