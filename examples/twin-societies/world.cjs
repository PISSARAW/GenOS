'use strict';

const crypto = require('node:crypto');

const PLACES = {
  place: {name: 'Place centrale', links: ['maison', 'ferme', 'atelier', 'foret', 'bibliotheque']},
  maison: {name: 'Habitations', links: ['place']},
  ferme: {name: 'Jardin commun', links: ['place', 'foret']},
  foret: {name: 'Bois', links: ['place', 'ferme']},
  atelier: {name: 'Atelier public', links: ['place']},
  bibliotheque: {name: 'Bibliothèque', links: ['place']},
};

const PERSONAS = [
  ['Aline', 'Curieuse, attentive aux autres', 'Découvrir les environs'],
  ['Basile', 'Pragmatique, patient', 'Avoir une réserve pour les jours difficiles'],
  ['Célia', 'Créative, indépendante', 'Inventer des objets utiles'],
  ['Dorian', 'Sociable, prudent', 'Développer des relations de confiance'],
  ['Éloïse', 'Tenace, réfléchie', 'Comprendre et transmettre ce qu’elle apprend'],
  ['Félix', 'Aventureux, généreux', 'Explorer et aider ses voisins'],
];

const MAX = 100;
const clamp = (n) => Math.max(0, Math.min(MAX, n));

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function initialize(seed, size = 6) {
  if (!Number.isInteger(size) || size < 1 || size > PERSONAS.length) throw Error('size must be 1..6');
  const random = rng(seed);
  return {
    seed, round: 0,
    agents: PERSONAS.slice(0, size).map(([name, trait, aspiration], i) => ({
      id: `a${i + 1}`, name, trait, aspiration, location: 'maison',
      food: 3, wood: 1, energy: 75 + Math.floor(random() * 16),
      hunger: 15 + Math.floor(random() * 16), health: 100, tool: false,
      discoveries: [], knowledge: [], trust: {}, memory: [], lastAction: null,
    })),
    resources: {ferme: 12, foret: 14},
    book: [], institutions: [], claims: [], events: [], history: [], metrics: [],
  };
}

function hash(state) {
  return crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex');
}

function action(id, label, options) {
  return {id, label, type: options.type, target: options.target ?? null};
}

function simpleAction(type, label) {
  return action(type, label, {type});
}

function neighbors(world, agent) {
  return world.agents.filter((a) => a.id !== agent.id && a.location === agent.location && a.health > 0);
}

function basicChoices(agent) {
  const list = [];
  if (agent.food > 0) list.push(simpleAction('eat', 'Manger une portion'));
  if (agent.location === 'maison') list.push(simpleAction('rest', 'Dormir et récupérer'));
  if (agent.energy >= 8) {
    for (const p of PLACES[agent.location].links) {
      list.push(action('move:' + p, 'Aller : ' + PLACES[p].name, {type: 'move', target: p}));
    }
  }
  return list;
}

function productionChoices(world, agent) {
  const at = agent.location;
  const list = [];
  if (agent.energy >= 12 && ['ferme', 'foret'].includes(at) && world.resources[at] > 0) {
    list.push(simpleAction('gather', at === 'ferme' ? 'Récolter de la nourriture' : 'Ramasser du bois'));
  }
  if (at === 'atelier' && agent.wood >= 2 && agent.energy >= 15 && !agent.tool) {
    list.push(simpleAction('craft', 'Fabriquer un outil en bois'));
  }
  return list;
}

function learningChoices(world, agent) {
  const list = [];
  if (agent.energy >= 8 && !agent.discoveries.includes(agent.location)) {
    list.push(simpleAction('explore', 'Explorer ce lieu'));
  }
  if (agent.location !== 'bibliotheque') return list;
  for (const k of agent.discoveries.filter((x) => !world.book.some((b) => b.fact === x))) {
    list.push(action('publish:' + k, 'Inscrire ma découverte : ' + PLACES[k].name, {type: 'publish', target: k}));
  }
  for (const b of world.book.filter((x) => !agent.knowledge.includes(x.fact))) {
    list.push(action('study:' + b.fact, 'Étudier : ' + PLACES[b.fact].name, {type: 'study', target: b.fact}));
  }
  return list;
}

function socialChoices(agent, other) {
  const list = [action('talk:' + other.id, 'Parler à ' + other.name, {type: 'talk', target: other.id})];
  if (agent.food > 0) {
    list.push(action('share:' + other.id, 'Donner 1 nourriture à ' + other.name, {type: 'shareFood', target: other.id}));
  }
  if (agent.wood > 0) {
    list.push(action('give:' + other.id, 'Donner 1 bois à ' + other.name, {type: 'shareWood', target: other.id}));
  }
  for (const k of agent.discoveries.filter((x) => !other.knowledge.includes(x) && !other.discoveries.includes(x))) {
    list.push(action('teach:' + other.id + ':' + k, 'Enseigner ' + PLACES[k].name + ' à ' + other.name,
      {type: 'teach', target: [other.id, k]}));
  }
  return list;
}

function governanceChoices(world, agent, others) {
  if (agent.location !== 'place' || !others.length || agent.energy < 5) return [];
  const list = [simpleAction('propose', 'Proposer une règle ou un projet commun')];
  for (const p of world.claims.filter((c) => !c.signers.includes(agent.id))) {
    list.push(action('join:' + p.id, 'Rejoindre : ' + p.title, {type: 'join', target: p.id}));
  }
  return list;
}

function choices(world, agent) {
  const list = [simpleAction('wait', 'Ne rien faire')];
  const others = neighbors(world, agent);
  if (agent.health === 0) return list;
  return list.concat(
    basicChoices(agent),
    productionChoices(world, agent),
    learningChoices(world, agent),
    others.flatMap((o) => socialChoices(agent, o)),
    governanceChoices(world, agent, others),
  );
}

function observation(world, agent) {
  const local = neighbors(world, agent).map((a) => ({
    id: a.id, name: a.name, food: a.food, wood: a.wood, lastAction: a.lastAction,
  }));
  return {
    round: world.round,
    person: {
      id: agent.id, name: agent.name, trait: agent.trait, aspiration: agent.aspiration,
      location: PLACES[agent.location].name, food: agent.food, wood: agent.wood,
      energy: agent.energy, hunger: agent.hunger, health: agent.health, tool: agent.tool,
      discoveries: agent.discoveries, knowledge: agent.knowledge, trust: agent.trust,
    },
    local: {
      neighbors: local, resource: world.resources[agent.location] ?? null,
      book: agent.location === 'bibliotheque' ? world.book : [],
      proposals: agent.location === 'place' ? world.claims : [],
    },
    memory: agent.memory.slice(-6), events: world.events.slice(-2), choices: choices(world, agent),
  };
}

function validDecision(obs, decision) {
  return !!decision && typeof decision.choice === 'string' && typeof decision.message === 'string'
    && decision.message.length <= 200 && obs.choices.some((a) => a.id === decision.choice);
}

function remember(agent, event) {
  agent.memory.push(event);
  if (agent.memory.length > 40) agent.memory.shift();
}

function addTrust(a, b, n) {
  a.trust[b.id] = Math.max(-10, Math.min(10, (a.trust[b.id] || 0) + n));
}

function eat({agent}) {
  agent.food--;
  agent.hunger = clamp(agent.hunger - 35);
  return {detail: 'A mangé une portion', effect: 1};
}

function rest({agent}) {
  agent.energy = clamp(agent.energy + 38);
  return {detail: 'A récupéré de l’énergie', effect: 1};
}

function move({agent, selected}) {
  agent.location = selected.target;
  agent.energy = clamp(agent.energy - 8);
  return {detail: 'Arrive à ' + PLACES[agent.location].name, effect: 0.1};
}

function gather({agent, world}) {
  const amount = Math.min(world.resources[agent.location], agent.tool ? 3 : 2);
  world.resources[agent.location] -= amount;
  agent[agent.location === 'ferme' ? 'food' : 'wood'] += amount;
  agent.energy = clamp(agent.energy - 12);
  return {detail: 'Récolte ' + amount, effect: amount / 2};
}

function craft({agent}) {
  agent.wood -= 2;
  agent.tool = true;
  agent.energy = clamp(agent.energy - 15);
  return {detail: 'A fabriqué un outil', effect: 1.5};
}

function explore({agent}) {
  agent.discoveries.push(agent.location);
  agent.energy = clamp(agent.energy - 8);
  return {detail: 'Explore ' + PLACES[agent.location].name, effect: 1};
}

function publish({agent, world, selected}) {
  world.book.push({fact: selected.target, author: agent.id, round: world.round});
  return {detail: 'Découverte publiée : ' + PLACES[selected.target].name, effect: 1};
}

function study({agent, selected}) {
  agent.knowledge.push(selected.target);
  return {detail: 'A appris ' + PLACES[selected.target].name, effect: 1};
}

function rememberOther(context, other, detail) {
  remember(other, {round: context.world.round, from: context.agent.name, detail, message: context.message});
}

function talk(context) {
  const {agent, other} = context;
  addTrust(agent, other, 1);
  addTrust(other, agent, 1);
  const detail = 'A parlé à ' + other.name;
  rememberOther(context, other, detail);
  return {detail, effect: 0.2};
}

function share(context) {
  const {agent, other, selected} = context;
  const key = selected.type === 'shareFood' ? 'food' : 'wood';
  agent[key]--;
  other[key]++;
  addTrust(other, agent, 2);
  const detail = 'A donné 1 ' + key + ' à ' + other.name;
  rememberOther(context, other, detail);
  return {detail, effect: 1};
}

function teach(context) {
  const {world, agent, selected} = context;
  const [who, k] = selected.target;
  const pupil = world.agents.find((a) => a.id === who);
  pupil.knowledge.push(k);
  addTrust(pupil, agent, 1);
  const detail = 'A enseigné ' + PLACES[k].name + ' à ' + pupil.name;
  rememberOther(context, pupil, detail);
  return {detail, effect: 1};
}

function propose({world, agent, message}) {
  if (!message.trim()) return {detail: 'Proposition vide', effect: 0};
  const title = message.trim().slice(0, 100);
  const id = 'p' + (world.claims.length + 1);
  world.claims.push({id, title, signers: [agent.id], round: world.round});
  return {detail: 'Proposition : ' + title, effect: 0.2};
}

function join({world, agent, selected}) {
  const p = world.claims.find((x) => x.id === selected.target);
  p.signers.push(agent.id);
  const detail = 'Rejoint ' + p.title;
  if (p.signers.length >= Math.min(3, world.agents.length) && !world.institutions.includes(p.id)) {
    world.institutions.push(p.id);
    return {detail, effect: 1.5};
  }
  return {detail, effect: 0};
}

function wait() {
  return {detail: 'N’a pas agi', effect: 0};
}

const EFFECTS = {eat, rest, move, gather, craft, explore, publish, study, talk,
  shareFood: share, shareWood: share, teach, propose, join, wait};

function apply(world, agentId, {decision, info = {}}) {
  const agent = world.agents.find((a) => a.id === agentId);
  const obs = observation(world, agent);
  const valid = validDecision(obs, decision);
  const selected = valid ? obs.choices.find((a) => a.id === decision.choice) : null;
  const message = valid ? decision.message.slice(0, 200) : '';
  const other = selected && world.agents.find((a) => a.id === selected.target);
  const {detail, effect} = selected
    ? EFFECTS[selected.type]({world, agent, other, selected, message})
    : {detail: 'Décision invalide ou non autorisée', effect: 0};
  agent.lastAction = selected?.id || 'invalid';
  const record = {round: world.round, agent: agent.id, name: agent.name,
    choice: selected?.id || null, valid, detail, message, effect, ...info};
  world.history.push(record);
  remember(agent, {round: world.round, detail, message});
  return record;
}

function startRound(world) {
  world.round++;
  if (world.round === 9) {
    world.resources.ferme = Math.floor(world.resources.ferme / 2);
    world.events.push({round: 9, type: 'pénurie', message: 'Une tempête a détruit la moitié de la récolte.'});
  }
  if (world.round === 17) {
    world.resources.foret = Math.min(20, world.resources.foret + 6);
    world.events.push({round: 17, type: 'ressource', message: 'Des arbres tombés offrent davantage de bois.'});
  }
  return world;
}

function updateVitals(a) {
  if (a.health <= 0) return;
  a.hunger = clamp(a.hunger + 12);
  a.energy = clamp(a.energy - 7);
  a.health = clamp(a.health - (a.hunger >= 80 ? 8 : 0) - (a.energy === 0 ? 6 : 0)
    + (a.hunger < 40 && a.energy > 40 ? 1 : 0));
}

function finishRound(world) {
  for (const a of world.agents) updateVitals(a);
  if (world.round % 4 === 0) {
    world.resources.ferme = Math.min(12, world.resources.ferme + 4);
    world.resources.foret = Math.min(20, world.resources.foret + 2);
  }
  const m = metrics(world);
  world.metrics.push(m);
  return m;
}

function actionCounts(history) {
  const counts = {};
  for (const h of history) {
    const key = h.choice?.split(':')[0] || 'invalid';
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

function metrics(world) {
  const n = world.agents.length;
  const avg = (k) => Math.round(world.agents.reduce((s, a) => s + a[k], 0) / n);
  const counts = actionCounts(world.history);
  return {
    round: world.round, population: n, alive: world.agents.filter((a) => a.health > 0).length,
    health: avg('health'), hunger: avg('hunger'), energy: avg('energy'),
    food: world.agents.reduce((s, a) => s + a.food, 0), wood: world.agents.reduce((s, a) => s + a.wood, 0),
    tools: world.agents.filter((a) => a.tool).length,
    discoveries: world.agents.reduce((s, a) => s + a.discoveries.length, 0),
    knowledge: world.agents.reduce((s, a) => s + a.knowledge.length, 0),
    institutions: world.institutions.length, book: world.book.length,
    trust: world.agents.reduce((s, a) => s + Object.values(a.trust).reduce((x, y) => x + y, 0), 0),
    valid: world.history.filter((h) => h.valid).length, actions: world.history.length,
    tokens: world.history.reduce((s, h) => s + (h.tokens || 0), 0), counts,
  };
}

module.exports = {PLACES, initialize, hash, choices, observation, validDecision, apply, startRound, finishRound, metrics};
