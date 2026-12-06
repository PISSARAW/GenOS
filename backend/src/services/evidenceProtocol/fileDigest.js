'use strict';

const fs = require('node:fs');
const crypto = require('node:crypto');

function consume(filename, visit) {
  const fd = fs.openSync(filename, 'r');
  const buffer = Buffer.alloc(196608);
  try {
    let length;
    while ((length = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) visit(buffer.subarray(0, length));
  } finally { fs.closeSync(fd); }
}

function rawHex(filename) {
  const hash = crypto.createHash('sha256');
  consume(filename, bytes => hash.update(bytes));
  return hash.digest('hex');
}

function base64Json(filename) {
  const hash = crypto.createHash('sha256').update('"');
  let carry = Buffer.alloc(0);
  consume(filename, bytes => {
    const joined = carry.length ? Buffer.concat([carry, bytes]) : bytes;
    const length = joined.length - joined.length % 3;
    hash.update(joined.subarray(0, length).toString('base64'));
    carry = Buffer.from(joined.subarray(length));
  });
  hash.update(carry.toString('base64')).update('"');
  return `sha256:${hash.digest('hex')}`;
}

module.exports = { rawHex, base64Json };
