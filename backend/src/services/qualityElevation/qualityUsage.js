'use strict';

function addCost(usage, value) {
  if (value == null) usage.costUsd = null;
  else if (usage.costUsd !== null) usage.costUsd += value;
}

module.exports = { addCost };
