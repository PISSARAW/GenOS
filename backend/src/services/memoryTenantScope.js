'use strict';

function requireMemoryScope(scope) {
  if (!scope?.organizationId || !scope.projectId) {
    throw Object.assign(new Error('Memory operations require organization and project scope.'),
      { code: 'TENANT_SCOPE_REQUIRED', status: 403 });
  }
  return { organizationId: scope.organizationId, projectId: scope.projectId };
}

async function replaySource(db, request, scope) {
  const tenant = requireMemoryScope(scope);
  if (request.trajectory && !request.trajectory.id && !request.trajectoryId) return request.trajectory;
  const id = request.trajectoryId || request.trajectory?.id;
  const params = [tenant.organizationId, tenant.projectId];
  if (id) params.push(id);
  const row = await db.get(`SELECT t.* FROM trajectories t JOIN workspaces w ON w.id = t.workspace_id
    WHERE w.organization_id = ? AND w.project_id = ? ${id ? 'AND t.id = ?' : ''}
    ORDER BY t.created_at DESC, t.id DESC LIMIT 1`, ...params);
  if (!row) throw Object.assign(new Error('No trajectory exists in this tenant scope.'),
    { status: 404, code: 'TRAJECTORY_NOT_FOUND' });
  return row;
}

module.exports = { requireMemoryScope, replaySource };
