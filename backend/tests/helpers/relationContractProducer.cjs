'use strict';

const fs = require('node:fs');
const [output, raw] = process.argv.slice(2);
const numbers = JSON.parse(raw);
if (!Array.isArray(numbers) || numbers.length > 16 || !numbers.every(Number.isSafeInteger)) {
  throw new Error('A bounded list of integers is required.');
}
fs.writeFileSync(output, `${JSON.stringify({ sum: numbers.reduce((sum, value) => sum + value, 0), count: numbers.length })}\n`);
