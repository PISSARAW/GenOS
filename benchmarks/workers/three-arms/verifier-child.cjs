'use strict';

const fs = require('node:fs');
const { digest } = require('../../../backend/src/services/evidenceProtocol/canonical');

async function main() {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  process.env.GENOS_LEAN_EXECUTABLE = input.toolchain.executable;
  process.env.GENOS_BENCHMARK_LEAN_VERSION = input.toolchain.version;
  process.env.GENOS_DISABLE_DOTENV = '1';
  try {
    const result = await require('./public-check.cjs').check(input);
    process.stdout.write(JSON.stringify({ ...result, caseId: input.item.id,
      nonce: input.nonce, candidateDigest: digest(input.answer) }));
  } catch (error) {
    process.stdout.write(JSON.stringify({ verified: null, reason: error.message,
      caseId: input.item.id, nonce: input.nonce, candidateDigest: digest(input.answer) }));
  }
}

if (require.main === module) main().then(() => process.exit(0)).catch(error => {
  console.error(error.stack); process.exitCode = 1;
});

module.exports = { main };
