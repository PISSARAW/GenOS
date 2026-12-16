'use strict';

function pick(source, keys) {
  return Object.fromEntries(keys.filter(key => source?.[key] !== undefined).map(key => [key, source[key]]));
}

function specialization(mission, topology) {
  if (topology === 'biocenose') return pick(mission, ['questionType', 'population', 'memberCandidates']);
  if (topology === 'a_team') {
    return pick(mission, ['teams', 'stageContracts', 'decisionAuthorities', 'interTeamContracts', 'multiteamLimits',
      'urgentMandate', 'incidentRoles', 'sitrepIntervalMinutes', 'operationalObjectives', 'phases',
      'handoffSummary', 'handoffState', 'artifactRefs', 'evidenceRefs']);
  }
  if (topology === 'holobionte') {
    return { variantCapabilities: pick(mission.fitContext,
      ['capabilities', 'localEngineAvailable', 'immunePlaneAvailable', 'successionAvailable']) };
  }
  if (topology === 'trinity') {
    return { experimentalDesign: mission.trinityExperimentalDesign, trinityJury: mission.trinityJury,
      adaptiveBudgetConfig: mission.trinityAdaptiveBudget, qdConfig: mission.trinityQD,
      trinityModels: mission.trinityModels,
      availableAdapters: require('../trinityVariantService').adapters.dispatchAdapterNames() };
  }
  return {};
}

function assertIdentity(topology, expected, actual) {
  if (!expected || expected === 'default' || actual === expected) return;
  const message = `Expected ${topology}/${expected}, received ${actual || 'no variant'}.`;
  throw Object.assign(new Error(message), { code: 'MORPHOGENESIS_TOPOLOGY_VARIANT_MISMATCH',
    topology, expectedVariant: expected, actualVariant: actual || null });
}

function assertComposition(topology, expected, composition) {
  const actual = topology === 'syncytium' ? composition.variantPolicy?.id : composition.variant;
  assertIdentity(topology, expected, actual);
}

function assertDedicated(plan, selection) {
  if (plan.topologyComposition) return;
  const topology = selection.selectedTopology;
  if (topology === 'a_team') {
    assertIdentity(topology, selection.selectedVariant, plan.aTeam?.executionPolicy?.variant);
  }
  if (topology === 'trinity') {
    const receipt = plan.trinity?.variantSelection;
    const variant = receipt?.variant === 'composed' ? receipt.selectedPreset : receipt?.variant;
    assertIdentity(topology, selection.selectedVariant, variant);
  }
}

module.exports = { specialization, assertComposition, assertDedicated };
