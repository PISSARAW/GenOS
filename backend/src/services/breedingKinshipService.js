'use strict';

const LIMIT = 2048;
const PARENT_TYPES = new Set(['parent', 'ancestor']);
const CHILD_TYPES = new Set(['child', 'descendant']);
const LATERAL_TYPES = new Set(['sibling', 'twin']);

function fail(code) { throw Object.assign(new Error(code), { code }); }

function bounded(rows) {
  if (rows.length > LIMIT) fail('BREEDING_LINEAGE_TOO_LARGE');
  return rows;
}

async function socialEdges(db, scope) {
  return bounded(await db.all(`SELECT source_agent_id AS sourceId, target_agent_id AS targetId,
    relation_type AS type, metadata_json FROM agent_relations
    WHERE organization_id IS ? AND project_id IS ? ORDER BY id LIMIT ?`,
  [scope.organizationId ?? null, scope.projectId ?? null, LIMIT + 1]));
}

async function canonicalEdges(db, scope) {
  return bounded(await db.all(`SELECT COALESCE(s.agent_id,s.id) AS sourceId,
    COALESCE(t.agent_id,t.id) AS targetId, 'parent' AS type FROM lineage_edges e
    JOIN lineage_nodes s ON s.id=e.source_node_id AND s.workspace_id=e.workspace_id
    JOIN lineage_nodes t ON t.id=e.target_node_id AND t.workspace_id=e.workspace_id
    JOIN workspaces w ON w.id=e.workspace_id
    WHERE w.organization_id IS ? AND w.project_id IS ?
      AND (s.node_type='agent' OR (s.node_type='core' AND s.agent_id IS NOT NULL))
      AND (t.node_type='agent' OR (t.node_type='core' AND t.agent_id IS NOT NULL)) ORDER BY e.id LIMIT ?`,
  [scope.organizationId ?? null, scope.projectId ?? null, LIMIT + 1]));
}

function addParent(parents, child, parent) {
  if (!parents.has(child)) parents.set(child, new Set());
  parents.get(child).add(parent);
}

function addEdge(graph, edge) {
  if (PARENT_TYPES.has(edge.type)) addParent(graph.parents, edge.targetId, edge.sourceId);
  if (CHILD_TYPES.has(edge.type)) addParent(graph.parents, edge.sourceId, edge.targetId);
  if (LATERAL_TYPES.has(edge.type)) graph.lateral.add(JSON.stringify([edge.sourceId, edge.targetId].sort()));
}

function historical(edge, at) {
  const metadata = JSON.parse(edge.metadata_json || '{}');
  return metadata.state !== 'proposed' && (metadata.validFrom ?? 0) <= at;
}

async function loadKinship(db, scope = {}) {
  const social = await socialEdges(db, scope);
  const canonical = await canonicalEdges(db, scope);
  bounded([...social, ...canonical]);
  const graph = { parents: new Map(), lateral: new Set() };
  const at = Date.now();
  for (const edge of social.filter((row) => historical(row, at))) addEdge(graph, edge);
  for (const edge of canonical) addEdge(graph, edge);
  return graph;
}

function ancestors(graph, agentId) {
  const result = new Set();
  const queue = [...(graph.parents.get(agentId) || [])];
  while (queue.length) {
    const id = queue.pop();
    if (id === agentId) fail('BREEDING_LINEAGE_INVALID');
    if (result.has(id)) continue;
    result.add(id);
    queue.push(...(graph.parents.get(id) || []));
  }
  return result;
}

function closeKin(graph, pair) {
  if (graph.lateral.has(JSON.stringify([...pair].sort()))) return true;
  if (ancestors(graph, pair[0]).has(pair[1])) return true;
  if (ancestors(graph, pair[1]).has(pair[0])) return true;
  const right = graph.parents.get(pair[1]) || new Set();
  return [...(graph.parents.get(pair[0]) || [])].some((parent) => right.has(parent));
}

module.exports = { loadKinship, closeKin };
