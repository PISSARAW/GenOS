'use strict';

const { parse } = require('../paired/provider.cjs');

function text(files, number) {
  const raw = files.bytes(`call-${number}-raw.txt`).toString('utf8');
  const body = parse(raw);
  if (body) return body.message?.content || '';
  return raw.trim().split('\n').map(parse).filter(Boolean)
    .map(chunk => chunk.message?.content || '').join('');
}

function candidates(files, records) {
  let content = 'a % b';
  return records.map((record, index) => {
    content = require('./trace.cjs').candidate(content, text(files, index + 1));
    return content;
  });
}

module.exports = { text, candidates };
