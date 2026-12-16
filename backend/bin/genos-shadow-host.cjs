'use strict';

// Explicit Node preload for a foreground orchestrator, before any mission payload is parsed.
const file = process.env.GENOS_SHADOW_MANIFEST;
const digest = process.env.GENOS_SHADOW_MANIFEST_SHA256;
if (process.env.GENOS_EXECUTION_MODE === 'worker') throw new Error('Worker cannot authorize a shadow trial.');
require('../src/services/morphogenesis/shadowTrialHost').authorizeManifest(file, digest);
delete process.env.GENOS_SHADOW_MANIFEST;
delete process.env.GENOS_SHADOW_MANIFEST_SHA256;
