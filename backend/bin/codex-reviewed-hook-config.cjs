'use strict';

const path = require('node:path');

function normalized(value) {
  const result = path.normalize(value);
  return process.platform === 'win32' ? result.toLowerCase() : result;
}

function isReviewedHookState(filename, content) {
  const lines = content.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length !== 4 || lines[0] !== '[features]' || !/^hooks\s*=\s*true$/.test(lines[1])) return false;
  const match = lines[2].match(/^\[hooks\.state\.('[^'\r\n]+'|"(?:[^"\\\r\n]|\\.)+")\]$/);
  if (!match || !/^trusted_hash\s*=\s*"sha256:[a-f0-9]{64}"$/.test(lines[3])) return false;
  let key;
  try { key = match[1][0] === "'" ? match[1].slice(1, -1) : JSON.parse(match[1]); }
  catch (_) { return false; }
  const expected = path.join(path.dirname(filename), 'hooks.json') + ':pre_tool_use:0:0';
  return normalized(key) === normalized(expected);
}

module.exports = { isReviewedHookState };
