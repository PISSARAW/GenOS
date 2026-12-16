'use strict';

const guard = require('./codex-worker-contract.cjs');

function wrap(state, callTool) {
  if (!state.codexWorker || !callTool) return callTool;
  let sequence = 0;
  return async request => {
    const item = { id: `bootstrap-${++sequence}`, type: 'mcp_tool_call',
      name: request.name, arguments: request.arguments };
    guard.observe(state, { type: 'item.started', item });
    const result = await callTool(request);
    guard.observe(state, { type: 'item.completed', item: { ...item, result } });
    return result;
  };
}

module.exports = { wrap };
