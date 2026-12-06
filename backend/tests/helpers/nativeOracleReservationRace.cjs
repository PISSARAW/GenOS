'use strict';

const { fork } = require('node:child_process');

function start(request) {
  const child = fork(__filename, [process.env.GENOS_DB_PATH, JSON.stringify(request)],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
  const state = { settled: false, value: null, stderr: '' };
  let markReady;
  const waiting = new Promise(resolve => { markReady = resolve; });
  const result = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('Reservation contender timed out.')); }, 10000);
    child.stderr.on('data', chunk => { state.stderr += chunk; });
    child.on('message', message => {
      if (message.type === 'waiting') markReady();
      if (message.type === 'result') state.value = message;
    });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('exit', code => {
      clearTimeout(timer);
      state.settled = true;
      if (code !== 0 || !state.value) reject(new Error(`Reservation contender failed (${code}): ${state.stderr}`));
      else resolve(state.value);
    });
  });
  const ready = Promise.race([waiting, result.then(() => {
    throw new Error('Reservation contender exited before its lock attempt.');
  })]);
  return { ready, result, isSettled: () => state.settled, stop: () => child.kill() };
}

async function contend() {
  process.env.GENOS_DISABLE_DOTENV = '1';
  const db = await require('../../src/db/sqliteDriver').open({ filename: process.argv[2], timeout: 5000 });
  const exec = db.exec.bind(db);
  db.exec = async sql => {
    if (sql === 'BEGIN IMMEDIATE;') process.send({ type: 'waiting' });
    return exec(sql);
  };
  try {
    const result = await require('../../src/services/epistemic/nativeOracleJournal')
      .reserve(db, JSON.parse(process.argv[3]));
    process.send({ type: 'result', owned: result.owned });
  } finally { await db.close(); if (process.connected) process.disconnect(); }
}

if (require.main === module) contend().catch(error => {
  console.error(error);
  process.exitCode = 1;
  if (process.connected) process.disconnect();
});

module.exports = { start };
