'use strict';

async function launch(input) {
  const { members, context } = input;
  const width = context.request.workerConcurrency === undefined ? Math.max(1, members.length)
    : require('../../topology/biologicalWorkerConcurrency.cjs').waveSize(context);
  const accepted = [];
  for (let offset = 0; offset < members.length; offset += width) {
    const batch = members.slice(offset, offset + width);
    const settled = await Promise.allSettled(batch.map(async (member, index) =>
      input.launchWorker({ db: input.db, context, member, index: offset + index + 1,
        parent: input.parent, suppliedWorkerId: member.workerId })));
    if (settled.some(result => result.status === 'rejected')) throw launchFailure(batch, settled);
    accepted.push(...settled.map(result => result.value));
  }
  return accepted;
}

function launchFailure(members, settled) {
  const failures = settled.flatMap((result, index) => result.status === 'rejected'
    ? [{ workerId: members[index].workerId, reason: String(result.reason?.message || result.reason),
      code: result.reason?.code || null }] : []);
  return Object.assign(new Error('Initial A-Team workers failed: ' + failures[0].reason), {
    code: 'A_TEAM_INITIAL_WORKER_FAILED', failures
  });
}

module.exports = { launch };
