'use strict';

require('../../src/db').getDatabase = async () => ({ get: async () => null,
  all: async () => [], run: async () => ({ changes: 0 }) });
require('../../src/services/agentMemoryContext').formatCognitiveMemoryPrompt = async () => '';
require('../../src/services/agentMemoryContext').compileExecutionMemory = async () => null;
require('../../src/services/strategyExecutionAdapter').executePipelineWithFeedback = async () => ({ results: [] });
require('../../bin/codex-worker-hook-trust.cjs').assertTrusted = async () => null;
require('../../bin/worker-mcp-inventory-preflight.cjs').runWorkerMcpInventoryPreflight = async () => ({
  availableTools: [], requiredTools: [], verifiedTools: [], coordination: null
});
