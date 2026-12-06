'use strict';

async function launch(input) {
  const { members, context } = input;
  const width = context.request.workerConcurrency === undefined ? Math.max(1, members.length)
    : require('../../topology/biologicalWorkerConcurrency.cjs').waveSize(context);
  const accepted = [];
  for (let offset = 0; offset < members.length; offset += width) {
    accepted.push(...await Promise.all(members.slice(offset, offset + width).map((member, index) =>
      input.launchWorker({ db: input.db, context, member, index: offset + index + 1,
        parent: input.parent, suppliedWorkerId: member.workerId }))));
  }
  return accepted;
}

module.exports = { launch };
