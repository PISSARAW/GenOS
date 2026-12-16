'use strict';

function options() {
  return ['-c', 'mcp_servers.genos.required=true',
    '-c', 'mcp_servers.genos.startup_readiness="connection"',
    '-c', 'features.code_mode.direct_only_tool_namespaces=["mcp__genos"]'];
}

module.exports = { options };
