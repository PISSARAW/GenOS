'use strict';

function normalize(shape, answer) {
  if (Array.isArray(shape)) {
    return Array.isArray(answer) ? answer.map(value => normalize(shape[0], value)) : answer;
  }
  if (shape && typeof shape === 'object') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return answer;
    return Object.fromEntries(Object.keys(shape).map(key => [key, normalize(shape[key], answer[key])]));
  }
  return answer;
}

module.exports = { normalize };
