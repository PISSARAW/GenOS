'use strict';

function resolve(request, members) {
  const assignments = request.worker_assignments || request.workerAssignments || {};
  const roles = new Set(members.map(member => member.role));
  const unknown = Object.keys(assignments).find(role => !roles.has(role));
  if (unknown) throw Object.assign(new Error(`Worker assignment '${unknown}' does not name a composed A-Team role.`),
    { code: 'A_TEAM_UNKNOWN_ASSIGNMENT_ROLE' });
  return assignments;
}

module.exports = { resolve };
