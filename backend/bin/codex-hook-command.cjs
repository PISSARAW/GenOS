'use strict';

const path = require('node:path');

function quote(value, platform) {
  return platform === 'win32' ? `'${value.replace(/'/g, "''")}'` : `'${value.replace(/'/g, "'\\''")}'`;
}

function command(platform = process.platform) {
  const executable = quote(process.execPath, platform);
  const script = quote(path.join(__dirname, 'genos-pre-tool-policy.cjs'), platform);
  return platform === 'win32' ? `& ${executable} ${script}; exit $LASTEXITCODE` : `${executable} ${script}`;
}

module.exports = { command };
