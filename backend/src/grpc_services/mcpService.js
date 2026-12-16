const mcpExecutor = require('../services/mcpExecutor');
const { evaluateToolGating } = require('../services/biomimeticToolGatingService');
const grpc = require('@grpc/grpc-js');
const MCP_CONTRACT_VERSION = 'genos.mcp/v1';

module.exports = {
  Ping: (call, callback) => callback(null, { status: "Service Mcp is alive via gRPC!" }),

  ListTools: async (call, callback) => {
    try {
      const tools = await mcpExecutor.listTools();
      const list = (tools || []).map((t) => ({
        name: t.name,
        description: t.description || '',
        schema_json: JSON.stringify(t.inputSchema || {})
      }));
      callback(null, { tools: list, contract_version: MCP_CONTRACT_VERSION });
    } catch (err) {
      callback({ code: grpc.status.UNAVAILABLE, message: 'MCP tool discovery failed: ' + err.message });
    }
  },

  CallTool: async (call, callback) => {
    // The shared gRPC secret authenticates a transport, not a tool principal.
    // Keep host capabilities on the identity-bound MCP transports.
    callback({ code: grpc.status.PERMISSION_DENIED,
      message: 'gRPC MCP execution requires a per-call principal and capability grant; shared-secret execution is disabled.' });
  },

  EvaluateGating: (call, callback) => {
    try {
      const { query, candidate_tools, threshold_mv } = call.request || {};
      const options = {};
      if (Number.isFinite(threshold_mv) && threshold_mv !== 0) options.thresholdMv = threshold_mv;
      const gating = evaluateToolGating(query || '', candidate_tools || [], options);
      callback(null, gatingResponse(gating));
    } catch (err) {
      callback({ code: grpc.status.INTERNAL, message: err.message || 'Gating evaluation failed.' });
    }
  }
};

function gatingResponse(gating) {
  return {
        requires_tools: Boolean(gating.requiresTools),
        disinhibited_tools: gating.disinhibitedTools || [],
        membrane_potential_mv: Number(gating.membranePotentialMv || 0),
        gate_state: gating.gateState || 'UNKNOWN',
        reason: gating.decisionReason || gating.reason || ''
  };
}
