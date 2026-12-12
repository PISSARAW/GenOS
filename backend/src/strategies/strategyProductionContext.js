'use strict';

const ENVIRONMENT = /\b(?:(?:en|in|on|to|into|sur|vers)\s+(?:(?:la|the)\s+)?(?:production|prod)|(?:production|prod)\s+(?:environment|system|server|database|service|cluster|outage|failure|bug)|(?:environnement|syst[eè]me|serveur|service|cluster|base de donn[eé]es)\s+(?:de\s+)?production)\b/i;
const OPERATION = /\b(?:deploy\w*|d[eé]ploy\w*|delete|drop|supprim\w*|effac\w*|restart|red[eé]marr\w*|migr\w*)\b[^.\n]{0,80}\b(?:production|prod)\b/i;

function productionEnvironment(text) {
  return ENVIRONMENT.test(text) || OPERATION.test(text);
}

function includesRiskTerm(text, terms) {
  return terms.some(term => term === 'production' ? productionEnvironment(text) : text.includes(term));
}

function incident(text) {
  return ['critical_bug_fix', 'hotfix', 'incident', 'intermittent', 'rare crash', 'outage', 'p0', 'sev1']
    .some(term => text.includes(term)) || productionEnvironment(text);
}

module.exports = { productionEnvironment, includesRiskTerm, incident };
