'use strict';

const fs = require('node:fs');
async function main() {
  const file = process.argv[2];
  if (!file || fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).size > 131072) throw new Error('REVIEW_RECIPE_FILE_INVALID');
  const recipe = JSON.parse(fs.readFileSync(file, 'utf8'));
  const result = await require('../src/services/relationReviews/native').reproduce(recipe);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}
main().catch(error => { console.error(error.code || error.message); process.exitCode = 1; });
