'use strict';
process.env.GENOS_DB_BOOTSTRAP_SKIP = '1';
process.once('message', async request => {
  process.env.GENOS_DB_PATH = request.filename;
  const storage = require('../../src/db');
  try {
    const db = await storage.getDatabase();
    const run = await require('../../src/services/aTeam/teamRunStore').load(db, request.teamRunId);
    const recovered = await require('../../src/services/aTeam/adaptation/liveMorphogenesisService')
      .maybeReplace({ db, run, runnerToken: request.runnerToken });
    process.send({ status: recovered.execution.liveMorphogenesis.status,
      workerId: recovered.members[1].workerId,
      commits: (await db.get('SELECT COUNT(*) AS n FROM agent_git_commits')).n,
      snapshots: (await db.get('SELECT COUNT(*) AS n FROM morphogenesis_transition_snapshots')).n });
  } catch (error) { process.send({ error: error.stack }); process.exitCode = 1; }
  finally { await storage.closeDatabase(); process.disconnect(); }
});
