'use strict';

const assert = require('node:assert/strict');
const { profileProblem } = require('../src/strategies/strategySelectorHelpers');
const { buildStrategyContract } = require('../src/services/strategyContractService');

const dataTasks = [
  'Agent de production : retourner une valeur de test.',
  'Production de données puis consommation du dossier par un autre agent.',
  'Le domaine production transmet un nonce au domaine consommation.'
];
for (const problem of dataTasks) {
  const profile = profileProblem(problem);
  assert.equal(profile.type, 'implementation', problem);
  assert.equal(profile.risk, 'low', problem);
  assert.equal(profile.reversibility, 'high', problem);
  assert.equal(buildStrategyContract({ problem }).promotion.require_human_approval, false, problem);
}

const operations = [
  'Déployer cette version en production.',
  'Restart the production service.',
  'Investigate the production database outage.',
  'Migrer la base de données de production.',
  'Ne rien modifier en production : seulement lire une valeur de test.',
  'Supprimer la production.',
  'Deploy to prod.',
  'Incident dans un service critique.'
];
for (const problem of operations) {
  const profile = profileProblem(problem);
  assert.equal(profile.risk, 'high', problem);
  assert.equal(buildStrategyContract({ problem }).promotion.require_human_approval, true, problem);
}
for (const problem of ['delete a record', 'payment processing', 'deploy an update']) {
  assert.equal(profileProblem(problem).risk, 'high', problem);
}
assert.equal(profileProblem('Agent de production : retourner une valeur.', { risk: 'high' }).risk, 'high');
console.log('Production domain is distinct from an operational production environment; real risk gates preserved.');
