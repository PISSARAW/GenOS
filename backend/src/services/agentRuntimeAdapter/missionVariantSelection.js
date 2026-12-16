'use strict';

const profiles = require('../morphogenesis/registry/topologyProfileService');
const { comparisonKey } = require('../morphogenesis/registry/variantIdentity');
const { topologyExpression } = require('../morphogenesis/expression/morphologyExpression');
const rules = require('./missionMorphogenesisRules');
let registry;

function oneVariant(values) {
  const ids = values.filter(id => id != null && id !== '');
  if (new Set(ids.map(comparisonKey)).size > 1) {
    throw Object.assign(new Error(`Conflicting requested variants: ${ids.join(', ')}.`),
      { code: 'MORPHOGENESIS_TOPOLOGY_VARIANT_MISMATCH' });
  }
  return ids[0];
}

function requestedVariant(mission, topology) {
  const ids = [mission.variantId, mission.variant_id, mission.variant];
  if (topology === 'trinity') ids.push(mission.trinityVariantId, mission.trinity_variant_id,
    mission.trinityVariant, mission.trinity_variant);
  if (topology === 'a_team') ids.push(mission.teamVariant, mission.team_variant);
  const expression = mission.morphologyExpression || mission.morphology_expression;
  if (expression?.kind === 'TOPOLOGY' && expression.topology === topology) ids.push(expression.variant);
  return oneVariant(ids);
}

function fitContext(request) {
  const source = request.fitContext || request.fit_context || {};
  const keys = ['capabilities', 'localEngineAvailable', 'immunePlaneAvailable', 'successionAvailable'];
  return Object.fromEntries(keys.filter(key => Object.hasOwn(source, key)).map(key => [key, source[key]]));
}

function preparedFor(mission, topology) {
  if (mission.seedVariant?.topology === topology) return mission.seedVariant;
  if (mission.morphology?.topology === topology) return mission.morphology;
  return {};
}

function teamSelection(policy) {
  if (!policy?.variant) return null;
  const evidence = policy.evidence || {};
  return { variantId: policy.variant, method: 'team_policy', reasons: evidence.signals || [],
    substituted: Boolean(evidence.fallbackFrom), fallback: Boolean(evidence.fallbackFrom),
    fallbackFrom: evidence.fallbackFrom, fallbackReason: evidence.fallbackReason };
}

function activeSelection(topology, plan) {
  if (topology === 'a_team' && plan?.aTeam?.activated) return teamSelection(plan.aTeam.executionPolicy);
  if (topology === 'trinity' && plan?.trinity?.activated) {
    const receipt = plan.trinity.variantSelection;
    const variantId = receipt?.selectedPreset || receipt?.variant;
    if (!variantId || variantId === 'composed') return null;
    return { variantId, method: receipt.method, reasons: receipt.reasons, confidence: receipt.confidence };
  }
  return null;
}

function resolveProfile(input, mission, plan) {
  const topology = input.proposedTopology;
  const prepared = preparedFor(mission, topology);
  const active = activeSelection(topology, plan);
  const request = requestedVariant(mission, topology);
  const variantId = oneVariant([request, prepared.variantId, active?.variantId]);
  const topologyProfile = mission.topologyProfile || prepared.topologyProfile;
  if (topologyProfile && topologyProfile.baseTopology !== topology) {
    throw Object.assign(new Error('Topology profile does not match the selected topology.'),
      { code: 'MORPHOGENESIS_TOPOLOGY_VARIANT_MISMATCH' });
  }
  registry ||= require('../morphogenesis/registry/topologyRegistry').createTopologyRegistry();
  const problemProfile = topology === 'holobionte'
    ? { ...input.problemProfile, ...fitContext(mission) } : input.problemProfile;
  const result = profiles.resolveRequestedProfile({ ...input, problemProfile, topologyProfile, variantId },
    topology, registry.variants);
  if (active && !topologyProfile && !request) result.variantSelection = active;
  return result;
}

function bindInput(input, mission, plan) {
  const topology = input.proposedTopology;
  if (!topology) return input;
  const profile = profiles.profileForGraph(resolveProfile(input, mission, plan));
  input.topologyProfile = profile;
  input.variantId = profile.selectedVariant;
  const expr = input.expression;
  if (expr?.kind === 'TOPOLOGY' && expr.topology === topology) {
    input.expression = { ...expr, variant: profile.selectedVariant,
      metadata: { ...expr.metadata, topologyProfile: profile } };
  } else if (!expr && rules.requestedTopology(mission)) {
    input.expression = topologyExpression(topology, profile.selectedVariant, { metadata: { topologyProfile: profile } });
  }
  return input;
}

function bindSelection(ctx) {
  const plan = ctx.morphogenesisSelection;
  if (!plan?.topologyProfile) return;
  const mission = ctx.normalizedMission;
  const topologyProfile = { ...plan.topologyProfile, variantSelection: plan.variantSelection,
    effectiveParameters: plan.variantParameters, selectedVariant: plan.selectedVariant };
  mission.seedVariant = { topology: plan.selectedTopology, topologyProfile, variantId: plan.selectedVariant,
    variantSelection: plan.variantSelection, variantParameters: plan.variantParameters };
}

function trinityVariant(mission) {
  const topology = mission.proposedTopology || mission.topologyId || mission.morphology?.topology;
  if (topology && topology !== 'trinity') return undefined;
  if (mission.trinityExperimentalDesign || mission.experimentalDesign) {
    return mission.trinityVariantId || mission.trinityVariant;
  }
  const variant = preparedFor(mission, 'trinity').variantId || requestedVariant(mission, 'trinity');
  return variant === 'default' ? undefined : variant;
}

function teamVariant(mission) {
  const variant = preparedFor(mission, 'a_team').variantId || requestedVariant(mission, 'a_team');
  return variant === 'default' ? undefined : variant;
}

module.exports = { requestedVariant, bindInput, bindSelection, trinityVariant, teamVariant, fitContext };
