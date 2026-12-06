'use strict';

async function read(input = {}) {
  const { db, missionId, context } = input;
  const sessionId = context?.sessionId
    || context?.topologySession?.sessionId
    || null;
  if (!sessionId) {
    return { status: 'incomplete', reason: 'syncytium_session_missing' };
  }
  if (context?.persistLifecycle === true) {
    const scope = await nativeScope(db, { missionId, sessionId });
    if (scope) return scope;
  }
  try {
    const syncytium = require('../syncytiumCoordinationService');
    const state = await syncytium.snapshot(sessionId, { db });
    const snapshots = await syncytium.listSnapshots(sessionId, { db });
    const replicas = await syncytium.inspectReplicas(sessionId, { db });
    const latest = snapshots.findLast(
      (snapshot) => snapshot.stateVersion === state.shared.totalOps
    );
    return {
      status: 'read',
      sessionId,
      shared: state.shared,
      consistency: state.consistency,
      snapshots,
      replicas,
      latest,
      totalOps: state.shared.totalOps,
      causalFrontier: state.shared.causalFrontier,
      invariantReceipts: state.consistency.invariantReceipts,
      failedInvariants: state.consistency.failedInvariants
    };
  } catch (error) {
    return { status: 'failed',
      reason: error.code || 'syncytium_state_unavailable', sessionId };
  }
}

async function nativeScope(db, input) {
  if (!db || !input.missionId) return { status: 'incomplete', reason: 'syncytium_scope_missing' };
  const row = await db.get("SELECT state_json FROM topology_sessions WHERE id=? AND topology='syncytium'", input.sessionId);
  let state;
  try { state = JSON.parse(row?.state_json); } catch { return { status: 'failed', reason: 'syncytium_session_state_invalid' }; }
  if (state?.missionId !== input.missionId) return { status: 'failed', reason: 'syncytium_mission_scope_mismatch' };
  return null;
}

module.exports = { read };
