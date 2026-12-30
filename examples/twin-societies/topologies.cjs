'use strict';

// The simulation is deliberately not a full orchestration mission: people have
// different goals, so collective missions must not be manufactured to activate a mode.
const world = require('./world.cjs');
const resolver = require('../../backend/src/services/morphogenesis/topologyResolverService');
const planner = require('../../backend/src/services/morphogenesis/morphogenesisPlannerService');
const governance = require('../../backend/src/services/governancePlaneService');
const provenance = require('../../backend/src/services/highImpactProvenanceGateService');
const routing = require('../../backend/src/services/rhizome/routing/routePlanner');

const digest = value => `sha256:${world.hash(value)}`;
const clamp = value => Math.max(0, Math.min(1, value));
const SHARED = new Set(['propose', 'join', 'publish']);
const INTERPERSONAL = new Set(['talk', 'teach', 'shareFood', 'shareWood']);

function unexploredChoices(obs) {
  const known = new Set([...obs.person.discoveries, ...obs.person.knowledge]);
  return obs.choices.filter(choice => choice.type === 'explore'
    || choice.type === 'move' && !known.has(choice.target));
}

function profileOf(obs) {
  const person = obs.person;
  const pressure = Math.max(person.hunger / 100, 1 - person.energy / 100, person.food === 0 ? 1 : 0);
  const exploration = unexploredChoices(obs).length / Math.max(1, obs.choices.filter(a => ['move', 'explore'].includes(a.type)).length);
  return { resource_allocation_focus: clamp(pressure), exploration_need: clamp(exploration * (1 - pressure)),
    uncertainty: clamp(exploration), needed_independence: 0.8, needed_diversity: clamp(exploration),
    shared_state_importance: clamp(obs.local.proposals.length / 3), a_team_eligible: false };
}

function proposalOf(obs) {
  const problemProfile = profileOf(obs);
  const currentState = { topology: 'biome', mode: 'biome', agents: new Map(), capabilities: [] };
  const ranking = resolver.resolveTopology({ problemProfile, currentState, availableCapabilities: [] });
  // Native plans are proposals, not authority to replace residents or launch workers.
  const plan = planner.planMorphogenesis({ problemProfile, currentState, budget: 0,
    proposedTopology: ranking.topology, missionId: `society:${obs.round}:${obs.person.id}`,
    mission: 'One resident deciding a bounded action in a closed simulation' });
  return { profile: problemProfile, recommended: ranking.topology, planned: plan.selectedTopology,
    rankings: ranking.rankings.map(item => ({ topology: item.topology, score: item.score, reasons: item.reasons })),
    plan: { topologyChanges: plan.topologyChanges, proposedSpawns: plan.spawnAgents?.length || 0,
      receipt: plan.receipt || null } };
}

function routeNode(nodeId, capabilities, evidence) {
  return { nodeId, capabilities, state: 'ACTIVE', availability: { status: 'AVAILABLE' },
    reliability: 1, cost: 0, latency: 0, evidenceRequirements: [evidence] };
}

function routeEdge(choice, source) {
  return { edgeId: choice.id, from: source, to: choice.id, status: 'ACTIVE', cost: 8,
    latency: 1, reliability: 1, compatibility: 1, successRate: 1, evidenceQuality: 1,
    conductivity: 1, trailState: { positive: 0, negative: 0, verifiedFlow: 0 } };
}

function exploreRoute(obs) {
  const available = unexploredChoices(obs);
  if (!available.length) return null;
  const source = `resident:${obs.person.id}`;
  const evidence = digest(obs);
  const nodes = [routeNode(source, [], evidence), ...available.map(a => routeNode(a.id, ['exploration-option'], evidence))];
  const edges = available.map(a => routeEdge(a, source));
  const route = routing.plan({ nodes, edges }, { needId: `explore:${obs.round}:${obs.person.id}`,
    capability: 'exploration-option', evidenceRequirements: [evidence], constraints: { cost: obs.person.energy } },
  { sourceNodeIds: [source], maxHops: 1, alternatives: available.length });
  if (!route.selected) return null;
  const firstAction = route.route.edgeIds[0];
  if (!available.some(a => a.id === firstAction)) return null;
  return { firstAction, alternativeActions: route.alternatives.map(a => a.edgeIds[0]), route };
}

function prepare(obs) {
  const proposal = proposalOf(obs);
  const evidence = digest(obs);
  const route = proposal.planned === 'rhizome' && proposal.recommended === 'rhizome' ? exploreRoute(obs) : null;
  const mechanism = route ? 'rhizome.routePlanner' : null;
  const fullTopology = 'biome';
  const receipt = { evidence, ...proposal, mechanism, fullTopology, fullTransitionExecuted: false,
    routing: route?.route || null, limitation: 'Only Biome inhabits the live world; native topology ranking and planning are not execution. Rhizome routing, when selected, guides a legal exploration choice without launching any additional worker.' };
  return { context: { morphology: { activeTopology: fullTopology, recommendedTopology: proposal.recommended,
    guidance: route ? { mechanism, suggestedChoice: route.firstAction, alternatives: route.alternativeActions } : null } }, receipt };
}

function actionRisk(choice) {
  if (SHARED.has(choice.type)) return { risk: 'MEDIUM', blastRadius: 'simulated-community' };
  if (INTERPERSONAL.has(choice.type)) return { risk: 'MEDIUM', blastRadius: 'simulated-neighbor' };
  return { risk: 'LOW', blastRadius: 'local' };
}

function authorize(obs, decision) {
  const valid = world.validDecision(obs, decision);
  const choice = valid ? obs.choices.find(a => a.id === decision.choice) : null;
  const action = choice ? actionRisk(choice) : { risk: 'MEDIUM', blastRadius: 'unverified' };
  const evidenceRefs = choice ? [digest(obs), digest(choice)] : [];
  const provenanceHash = choice ? digest({ observation: obs, decision }) : null;
  const base = governance.defineContext({ principal: obs.person.id, project: 'twin-societies',
    authority: 'simulation-only', leases: ['society.action'], actionRisk: action.risk, autonomyLevel: 'bounded' });
  const context = { ...base, evidenceRefs, provenanceHash };
  const verdict = governance.evaluate({ context, action: { ...action, reversibility: 'reversible' } });
  const proof = provenance.gate({ ...action, action: choice?.type || 'unverified', evidenceRefs, provenanceHash, allowHumanReview: false });
  const allowed = valid && ['APPROVE', 'BOUNDED_APPROVE'].includes(verdict.verdict) && proof.verdict === 'ALLOW';
  return { allowed, receipt: { ...verdict, provenance: proof, evidenceRefs, provenanceHash, action: choice?.id || null, allowed } };
}

function outcome(morphology, record) {
  const route = morphology?.routing?.route;
  if (!route) return { mechanism: null, routeOffered: false, routeFollowed: false, verifiedApplied: false };
  const action = route.edgeIds[0];
  const routeFollowed = record?.choice === action;
  const verifiedApplied = routeFollowed && record.valid === true && record.receipt?.status === 'verified';
  return { mechanism: morphology.mechanism, routeOffered: true, suggestedChoice: action,
    routeFollowed, verifiedApplied, evidence: verifiedApplied ? digest(record) : null };
}

module.exports = { prepare, authorize, outcome, profileOf };
