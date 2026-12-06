'use strict';

const deadline = Number(process.env.GENOS_CAMPAIGN_DEADLINE);
if (!Number.isSafeInteger(deadline) || deadline <= Date.now()) throw new Error('campaign-host-deadline-required');
const timer = setTimeout(() => process.exit(0), deadline - Date.now());
process.once('disconnect', () => process.exit(1));
require('./genos-daemon.cjs').main().catch(error => {
  clearTimeout(timer);
  process.stderr.write('Fatal: ' + error.message + '\n');
  process.exit(1);
});
