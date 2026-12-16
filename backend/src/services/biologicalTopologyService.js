'use strict';

const biologicalModeService = require('./biologicalModeService');
const biocenoseService = require('./biocenoseService');
const syncytiumCoordinationService = require('./syncytiumCoordinationService');
const holobionteCoordinationService = require('./holobionteCoordinationService');
const metapopulationCoordinationService = require('./metapopulationCoordinationService');
const rhizomeCoordinationService = require('./rhizomeCoordinationService');
const biomeCoordinationService = require('./biomeCoordinationService');
const trinityService = require('./trinityService');
const aTeamService = require('./aTeamService');
const topologyWorkerKindService = require('./topologyWorkerKindService');
const syncytiumVariantWorkerService = require('./syncytiumVariantWorkerService');

function normalizeMode(mode) {
  const key = String(mode || '').trim().toLowerCase().replace(/[-\s]+/g, '_');
  if (key === 'ateam') return 'a_team';
  return key === 'holobiont' ? 'holobionte' : key;
}

async function applyOrganization({ db, orchestratorId, organization, reason, enabled = true }) {
  if (!enabled || !organization || !orchestratorId) return;
  const dynamicOrganization = require('./dynamicOrganizationService');
  await dynamicOrganization.changeOrganization(db, { orchestratorId, organization, reason, changedBy: orchestratorId });
}

async function composeKnownMode(context) {
  switch (context.key) {
    case 'trinity': return composeTrinity(context);
    case 'a_team': return composeATeam(context);
    case 'biocenose': return composeBiocenose(context);
    case 'syncytium': return composeSyncytium(context);
    case 'holobionte': return composeHolobionte(context);
    case 'metapopulation': return composeMetapopulation(context);
    case 'rhizome': return composeRhizome(context);
    case 'biome': return composeBiome(context);
    default: return null;
  }
}

async function composeMode(input = {}) {
  const context = { ...input, key: normalizeMode(input.mode) };
  if (context.key === 'isolated_baseline') return require('./isolatedBaselineTopologyService').compose(context);
  if (context.key === 'axolotl' || context.key === 'plastique') return composeAxolotl(context);
  const composition = await composeKnownMode(context)
    || { members: biologicalModeService.compose(context.key, context.mission) };
  return topologyWorkerKindService.applyTopologyWorkerKinds(
    context.key, composition, context.workerAssignments || context.options?.workerAssignments
  );
}

function composeTrinity({ mission, options = {} }) {
  const members = trinityService.compose(mission, options);
  return { members, variant: members[0]?.variant, variantSelection: members[0]?.variantSelection };
}

function composeATeam({ mission, options = {} }) {
  const analysis = aTeamService.analyzeMission(mission);
  if (!analysis.recommended) {
    throw Object.assign(new Error('A-Team requires at least two detected competency domains.'), {
      code: 'A_TEAM_MULTIDISCIPLINARY_REQUIRED'
    });
  }
  const dependencies = Object.fromEntries(analysis.members.map((member) => [member.label, member.dependsOn]));
  const members = aTeamService.compose({
    projectGoal: mission,
    subSystems: analysis.detectedDomains,
    assignedRoles: analysis.members.map((member) => member.role),
    modelTiers: analysis.members.map((member) => member.modelTier),
    dependencies,
    available: options.available ?? aTeamService.MAX_MEMBERS
  });
  const dispatch = require('./aTeam/dispatchPolicyService').prepareDispatchPolicy({
    mission: { goal: mission, variant: options.variantId || options.variant,
      teams: options.teams, stageContracts: options.stageContracts, decisionAuthorities: options.decisionAuthorities,
      interTeamContracts: options.interTeamContracts, multiteamLimits: options.multiteamLimits }, members
  });
  return {
    members: dispatch.members,
    variant: dispatch.policy.variant,
    variantPolicy: dispatch.policy,
    variantSelection: {
      variant: dispatch.policy.variant,
      method: dispatch.policy.evidence.explicit ? 'explicit' : 'mission_fit',
      reasons: dispatch.policy.evidence.signals
    }
  };
}

function composeBiocenose({ db, orchestratorId, mission, options = {} }) {
  return biocenoseService.prepareCommunity({ db, orchestratorId, mission, options });
}

async function composeSyncytium({ db, orchestratorId, mission, options = {} }) {
  const schema = options.sessionOptions?.schema || readSyncytiumSchema();
  const initialConfiguration = composeSyncytiumInitialConfiguration(options, schema);
  const variantId = options.variantId || options.variant;
  const selectedVariantId = require('./syncytium/variants/variantPolicyRegistry')
    .selectPolicy(mission, { variantId }).id;
  const identityPlan = initialConfiguration.useVariantRuntime === true
    ? require('./syncytium/variants/syncytiumWorkerIdentityPlan').prepare(
      orchestratorId, selectedVariantId, initialConfiguration)
    : null;
  const configuration = identityPlan?.configuration || initialConfiguration;
  const session = await syncytiumCoordinationService.createPolicySession(mission, {
    variantId,
    configuration,
    sessionOptions: {
      ...(options.sessionOptions || {}), db,
      missionId: options.missionId,
      nuclearDomains: options.sessionOptions?.nuclearDomains
    }
  });
  session.members = [...session.members, ...syncytiumVariantWorkerService.membersForSession(session)];
  if (identityPlan) session.members = session.members.map((member, index) => ({
    ...member, workerId: identityPlan.workerIds[index]
  }));
  if (session.variantPolicy?.runtimeMode === 'specialized') {
    const actions = require('./syncytium/variants/variantToolRouter').ACTIONS[session.variantPolicy.id] || [];
    session.members = session.members.map((member) => ({ ...member,
      mission: `${member.mission}\n\nVARIANT API: use genos_topology_session with operation "variant", session_id, variant_action from [${actions.join(', ')}], and variant_input containing the action arguments. Cite the returned operation receipt. Generic apply/branch/promote are disabled for this specialized session.`
    }));
  }
  await applyOrganization({ db, orchestratorId, organization: session.organization,
    reason: 'Syncytium mode activation', enabled: options.activateOrganization !== false });
  return session;
}

function readSyncytiumSchema() {
  const serialized = process.env.GENOS_SYNCYTIUM_SESSION_SCHEMA;
  return serialized ? JSON.parse(serialized) : undefined;
}

async function composeHolobionte({ db, orchestratorId, mission, options = {} }) {
  const composition = holobionteCoordinationService.composeHolobiont(mission, options);
  if (db?.exec) {
    const opened = await require('./holobionteService').openMissionHost(db, { ...options,
      hostId: options.hostId || orchestratorId, missionId: options.missionId || mission });
    composition.holobiontId = opened.session.holobiontId;
    composition.hostSession = opened.session;
    composition.runtimeStatus = 'AWAITING_ADMISSION';
  }
  await applyOrganization({ db, orchestratorId, organization: composition.organization,
    reason: 'Holobionte mode activation', enabled: options.activateOrganization !== false });
  return composition;
}

async function composeMetapopulation({ db, orchestratorId, mission, options = {} }) {
  const composition = await metapopulationCoordinationService.createMetapopulationSession(mission, {
    ...options, db, orchestratorId
  });
  await applyOrganization({ db, orchestratorId, organization: composition.organization,
    reason: 'Metapopulation mode activation', enabled: options.activateOrganization !== false });
  return composition;
}

async function composeRhizome({ db, orchestratorId, mission, options = {} }) {
  const session = await rhizomeCoordinationService.composeRhizome(mission, { ...options, db,
    members: options.sessionOptions?.members });
  await applyOrganization({ db, orchestratorId, organization: session.organization,
    reason: 'Rhizome mode activation', enabled: options.activateOrganization !== false });
  return session;
}

async function composeBiome({ db, orchestratorId, mission, options = {} }) {
  const composition = await biomeCoordinationService.composeBiome(mission, { ...options, db });
  await applyOrganization({ db, orchestratorId, organization: composition.organization,
    reason: 'Biome mode activation', enabled: options.activateOrganization !== false });
  return composition;
}

async function composeAxolotl(input) {
  return require('./axolotlCompositionService').compose(input);
}

module.exports = { composeMode, normalizeMode };

function composeSyncytiumInitialConfiguration(options, schema) {
  return { useVariantRuntime: true, ...(options.configuration || (schema ? {
    fields: schema.fields, invariants: schema.invariants
  } : {})) };
}
