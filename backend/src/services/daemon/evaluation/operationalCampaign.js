'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { open } = require('../../../db/sqliteDriver');
const territories = require('../daemonTerritoryService');
const files = require('../cartography/territoryFiles');

const HOST = path.resolve(__dirname, '../../../../bin/genos-daemon-campaign-host.cjs');
const EVIDENCE_ROOT = path.resolve(__dirname, '../../../../../.genos-agent-worlds/daemon-campaigns');

function validate(config) {
  if (!Array.isArray(config.projects) || !config.projects.length || config.projects.length > 8) throw new Error('campaign-projects-required');
  validateTiming(config);
  for (const project of config.projects) validateProject(project);
}

function validateTiming(config) {
  if (!Number.isSafeInteger(config.durationMs) || config.durationMs < 1000 || config.durationMs > 86400000) throw new Error('campaign-duration-invalid');
  if (!Number.isSafeInteger(config.intervalMs) || config.intervalMs < 1000 || config.intervalMs > 60000) throw new Error('campaign-interval-invalid');
}

function validateProject(project) {
  if (!path.isAbsolute(project.rootPath) || !files.validScope(project.rootPath, project.scopePath || '/')) throw new Error('campaign-scope-invalid');
}

function environment(directory) {
  return { ...process.env, GENOS_DB_PATH: path.join(directory, 'campaign.db'), GENOS_DISABLE_DOTENV: '1',
    GENOS_DB_BOOTSTRAP_SKIP: '1', GENOS_SKIP_BOOT_DB_BACKUP: '1', GENOS_DB_BACKUP_SKIP: '1',
    GENOS_CONFIG_DIR: path.join(directory, 'config'), GENOS_REPORT_DIR: path.join(directory, 'reports'),
    GENOS_STARTUP_DIR: path.join(directory, 'startup'), GENOS_JOB_WORKER: '0', GIT_OPTIONAL_LOCKS: '0' };
}

function launch(context, project) {
  const log = fs.createWriteStream(path.join(context.directory, project.daemonId + '.log'), { flags: 'a' });
  const child = spawn(process.execPath, [HOST, '--territory', project.territoryId, '--daemon-id', project.daemonId], {
    env: { ...context.env, GENOS_CAMPAIGN_DEADLINE: String(context.startedAt + context.config.durationMs + 5000) },
    cwd: path.resolve(__dirname, '../../../../..'), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc']
  });
  const host = { child, startedAt: Date.now(), closed: false, errors: 0 };
  log.on('error', () => { host.errors += 1; child.kill(); });
  child.stdout.pipe(log, { end: false });
  child.stderr.on('data', chunk => {
    log.write(chunk);
    if (/Fatal:|Event poll failed:|Heartbeat failed:|Repository observation failed:/.test(String(chunk))) host.errors += 1;
  });
  child.once('error', () => { host.errors += 1; });
  host.completion = new Promise(resolve => child.once('close', code => {
    host.closed = true; host.exitCode = code; log.end(); resolve();
  }));
  project.host = host;
  return host;
}

async function prepare(context) {
  context.db = await open({ filename: context.env.GENOS_DB_PATH });
  await context.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=30000;');
  context.projects = [];
  for (const [index, input] of context.config.projects.entries()) {
    const head = execFileSync('git', ['-C', input.rootPath, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true }).trim();
    const project = { ...input, territoryId: 'territory.campaign-' + index, daemonId: 'daemon.campaign-' + index };
    const created = await territories.createTerritory(context.db, { id: project.territoryId,
      organizationId: 'campaign', projectId: 'campaign-' + index, workspaceId: 'campaign-' + index,
      repoIdentity: input.name || 'project-' + index, rootPath: input.rootPath, scopePath: input.scopePath || '/', headSha: head });
    if (!created.found) throw new Error('campaign-territory-rejected');
    context.projects.push(project);
    launch(context, project);
  }
}

function heartbeatAge(raw, now) {
  const text = String(raw || '');
  const timestamp = Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(text) ? text : text.replace(' ', 'T') + 'Z');
  return Number.isFinite(timestamp) ? now - timestamp : null;
}

async function sample(context, project) {
  const row = await context.db.get(`SELECT r.health, r.activity, r.last_heartbeat_at,
    t.head_sha, t.indexed_head_sha, t.state FROM daemon_runtime_state r
    JOIN daemon_territories t ON t.id = r.territory_id WHERE r.daemon_id = ?`, project.daemonId);
  const now = Date.now();
  const observation = observationOf(project, row, now);
  context.report.samples.push(observation);
  if (observationFailed(observation)) context.report.failures.push(observation);
  if (project.restarted && observation.healthy && observation.fresh) context.report.restartRecovered = true;
}

function observationFailed(observation) {
  return !observation.plannedDown && !observation.starting && (!observation.healthy || !observation.fresh);
}

function observationOf(project, row, now) {
  const age = heartbeatAge(row?.last_heartbeat_at, now);
  const plannedDown = Boolean(project.restartAt && now < project.restartAt);
  const starting = now - project.host.startedAt < 60000;
  const healthy = !project.host.closed && row?.health === 'HEALTHY' && age !== null && age < 90000;
  const fresh = Boolean(row && row.head_sha === row.indexed_head_sha && row.state !== 'STALE');
  return { at: new Date(now).toISOString(), name: project.name, plannedDown, starting,
    healthy, fresh, headSha: row?.head_sha || null, indexedHeadSha: row?.indexed_head_sha || null,
    activity: row?.activity || null, heartbeatAgeMs: age, errors: project.host.errors };
}

async function restartDrill(context) {
  if (context.config.durationMs < 300000) return;
  const project = context.projects[0];
  const now = Date.now();
  if (!project.restartAt && !project.restarted && elapsed(context) >= context.config.durationMs / 2) {
    project.host.child.kill('SIGKILL');
    await project.host.completion;
    project.restartAt = Date.now() + 125000;
    context.report.restartCutAt = new Date().toISOString();
  }
  if (project.restartAt && now >= project.restartAt) {
    context.report.hostErrors += project.host.errors;
    launch(context, project);
    project.restartAt = null;
    project.restarted = true;
    context.report.restartLaunchedAt = new Date().toISOString();
  }
}

function persist(context) {
  const target = path.join(context.directory, 'report.json');
  fs.writeFileSync(target + '.tmp', JSON.stringify(context.report, null, 2));
  fs.renameSync(target + '.tmp', target);
}

function verdict(report) {
  if (report.failures.length || report.hostErrors || !report.finalHealthy) return 'FAILED';
  if (report.elapsedMs < report.requiredDurationMs) return 'INCOMPLETE';
  if (report.requiredDurationMs < 1800000) return 'SMOKE_ONLY';
  return report.restartRecovered ? 'QUALIFIED_BOUNDED' : 'INCOMPLETE';
}

function elapsed(context) {
  return performance.now() - context.startedMonotonic;
}

async function run(config) {
  validate(config);
  const directory = path.join(EVIDENCE_ROOT, randomUUID());
  fs.mkdirSync(directory, { recursive: true });
  const context = { config, directory, env: environment(directory), startedAt: Date.now(), startedMonotonic: performance.now(), projects: [],
    report: { schema: 'genos.daemon-operational-campaign/v1', status: 'RUNNING',
      startedAt: new Date().toISOString(), requiredDurationMs: config.durationMs, projects: config.projects,
      samples: [], failures: [], hostErrors: 0, restartRecovered: false, authority: 'read-only', promotionAllowed: false } };
  try {
    await prepare(context);
    console.log(JSON.stringify({ campaignDirectory: directory, startedAt: context.report.startedAt }));
    while (elapsed(context) < config.durationMs) {
      await restartDrill(context);
      for (const project of context.projects) await sample(context, project);
      persist(context);
      await new Promise(resolve => setTimeout(resolve, Math.min(config.intervalMs, config.durationMs - elapsed(context))));
    }
    context.report.finalHealthy = true;
    for (const project of context.projects) {
      await sample(context, project);
      const last = context.report.samples.at(-1);
      context.report.finalHealthy &&= last.healthy && last.fresh;
      context.report.hostErrors += project.host.errors;
    }
    context.report.elapsedMs = elapsed(context);
    context.report.status = verdict(context.report);
  } catch (error) {
    context.report.status = 'FAILED';
    context.report.error = error.message;
  } finally {
    for (const project of context.projects) {
      if (!project.host.closed) project.host.child.kill('SIGTERM');
      await project.host.completion;
    }
    await context.db?.close();
    context.report.completedAt = new Date().toISOString();
    persist(context);
  }
  return { directory, report: context.report };
}

module.exports = { run, validate, verdict };
