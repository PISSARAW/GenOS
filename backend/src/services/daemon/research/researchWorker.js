'use strict';

const { fork } = require('node:child_process');
const path = require('node:path');

function execute(job) {
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, 'sourceWorker.cjs'), [], {
      windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, GENOS_JOB_WORKER: '0', GENOS_DISABLE_DOTENV: '1' }
    });
    let message;
    const timer = setTimeout(() => { child.kill(); reject(new Error('research-worker-deadline')); }, Math.max(1, job.expiresAt - Date.now()));
    child.once('error', reject);
    child.once('message', value => { message = value; });
    child.once('exit', code => {
      clearTimeout(timer);
      if (code !== 0 || !message?.result) reject(new Error(message?.error || 'research-worker-outcome-unknown'));
      else resolve({ ...message.result, processId: child.pid });
    });
    child.send(job);
  });
}

module.exports = { execute };
