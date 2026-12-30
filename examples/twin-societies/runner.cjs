'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseArgs } = require('node:util');
const world = require('./world.cjs');
const model = require('./model.cjs');

const PROTOCOL = 'Twin Societies V2';
const FIXTURE = 'synthetic fixture (not evidence)';
const DB_NAME = 'genos.sqlite';

function parseOptions(argv = process.argv.slice(2)) {
  return parseArgs({
    args: argv,
    options: {
      agents: { type: 'string', default: '6' },
      days: { type: 'string', default: '7' },
      rounds: { type: 'string' },
      seed: { type: 'string', default: '42' },
      out: { type: 'string' },
      fixture: { type: 'boolean', default: false },
      resume: { type: 'boolean', default: false },
      batch: { type: 'string' },
    },
  }).values;
}

function atomic(file, value) {
  const temp = file + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(value, null, 2));
  fs.renameSync(temp, file);
}

function read(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function digest(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function persistSummary(out, report) {
  atomic(path.join(out, 'state.json'), report);
  atomic(path.join(out, 'summary.json'), {
    protocol: report.protocol,
    status: report.status,
    A: world.metrics(report.A),
    B: world.metrics(report.B),
    genosTicks: report.genosTicks,
    ...(report.error ? { error: report.error } : {}),
  });
}

function assertBoundary(report) {
  const round = report.A.round;
  const agents = report.protocol.agents;
  for (const arm of [report.A, report.B]) {
    if (arm.round !== round || arm.metrics.length !== round ||
      arm.history.length !== round * agents) {
      throw Error('refusing partial round checkpoint');
    }
  }
  if (report.genosTicks.length !== round) {
    throw Error('GenOS feedback count differs from completed rounds');
  }
  return round;
}

function checkpointFiles(out, relative) {
  const dir = path.join(out, relative);
  return { dir, db: path.join(dir, DB_NAME), state: path.join(dir, 'state.json') };
}

async function checkpoint(out, report, controller) {
  const round = assertBoundary(report);
  const relative = 'checkpoints/r' + String(round).padStart(3, '0');
  const { dir, db, state } = checkpointFiles(out, relative);
  fs.mkdirSync(dir, { recursive: true });
  await controller.backup(db);
  atomic(state, report);
  atomic(path.join(out, 'checkpoint.json'), {
    round,
    dir: relative,
    stateSha256: digest(state),
    dbSha256: digest(db),
    genosSession: controller.sessionId,
  });
}

function terminal(status) {
  return ['complete', 'complete_with_rejections'].includes(status) ||
    status.startsWith('stopped_by_genos:');
}

function validateCheckpoint(marker, report) {
  if (!/^checkpoints\/r\d{3}$/.test(marker.dir)) throw Error('invalid checkpoint path');
  if (report.protocol.name !== PROTOCOL) throw Error('cannot resume an earlier protocol');
  if (assertBoundary(report) !== marker.round ||
    report.protocol.genosSession !== marker.genosSession) {
    throw Error('checkpoint state mismatch');
  }
  if (terminal(report.status) || marker.round >= report.protocol.rounds) {
    throw Error('campaign finished');
  }
}

function archiveDbFiles(out) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const file = path.join(out, DB_NAME + suffix);
    if (fs.existsSync(file)) {
      fs.renameSync(file, path.join(out, 'previous-' + crypto.randomUUID() + suffix));
    }
  }
}

function restoreLogs(out, report) {
  for (const arm of ['A', 'B']) {
    const history = report[arm].history;
    const lines = history.map(record => JSON.stringify(record) + '\n');
    fs.writeFileSync(path.join(out, arm + '.jsonl'), lines.join(''));
  }
}

function recover(out) {
  const marker = read(path.join(out, 'checkpoint.json'));
  if (!/^checkpoints\/r\d{3}$/.test(marker.dir)) throw Error('invalid checkpoint path');
  const { db, state } = checkpointFiles(out, marker.dir);
  if (digest(state) !== marker.stateSha256 || digest(db) !== marker.dbSha256) {
    throw Error('checkpoint digest mismatch');
  }
  const report = read(state);
  validateCheckpoint(marker, report);
  const current = path.join(out, 'state.json');
  if (fs.existsSync(current) && terminal(read(current).status)) {
    throw Error('campaign finished');
  }
  archiveDbFiles(out);
  fs.copyFileSync(db, path.join(out, DB_NAME));
  restoreLogs(out, report);
  return report;
}

function configFrom(args, report) {
  if (report) {
    const { agents, rounds, seed, mode } = report.protocol;
    return { agents, rounds, seed, fixture: mode === FIXTURE };
  }
  return {
    agents: Number(args.agents),
    rounds: Number(args.rounds ?? Number(args.days) * 4),
    seed: Number(args.seed),
    fixture: args.fixture,
  };
}

function checkConfig({ agents, rounds, seed }) {
  if (!Number.isInteger(agents) || agents < 1 || agents > 6) throw Error('Invalid agent count');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 120) throw Error('Invalid rounds');
  if (!Number.isInteger(seed)) throw Error('Invalid seed');
}

async function fixtureDecision() {
  return {
    output: { choice: 'wait', message: 'fixture only' },
    tokens: 20,
    model: 'fixture',
    latencyMs: 0,
  };
}

function makeReport(config, worlds, controller) {
  const { A, B } = worlds;
  const { agents, rounds, seed, fixture } = config;
  return {
    protocol: {
      name: PROTOCOL,
      version: 2,
      mode: fixture ? FIXTURE : 'live local inference',
      agents,
      rounds,
      seed,
      model: fixture ? 'fixture' : model.MODEL,
      genosCommit: controller.commit,
      genosSession: controller.sessionId,
      initialWorldHash: world.hash(A),
      tokenCapPerArm: agents * rounds * model.RESERVED,
      startedAt: new Date().toISOString(),
    },
    A, B,
    status: 'running',
    genosTicks: [],
    notes: 'Both arms share world rules, initial conditions, model, and action interface. Arm B records native GenOS concept evidence and verified decision feedback. V2 pilot, not a demonstration of general efficacy.',
  };
}

function ensureFresh(out) {
  const entries = fs.readdirSync(out).filter(entry => entry !== 'run.lock');
  if (entries.length) throw Error('Refusing to overwrite an existing run. Choose another output directory or resume.');
}

function worldsFor(report, config) {
  if (report) return { A: report.A, B: report.B };
  const A = world.initialize(config.seed, config.agents);
  const B = world.initialize(config.seed, config.agents);
  if (world.hash(A) !== world.hash(B)) throw Error('worlds differ');
  return { A, B };
}

function turnOrder(round, agents) {
  const order = round % 2 ? ['A', 'B'] : ['B', 'A'];
  return Array.from({ length: agents }, (_, n) => ({
    index: (n + round - 1) % agents,
    order,
  }));
}

function infraError(error) {
  return /fetch failed|time.?out|abort|network|ECONN|ENOTFOUND|HTTP [45]\d\d|wrong model|token accounting invalid/i.test(String(error));
}

async function getAction(arm, obs, runtime) {
  if (arm === 'A') {
    const result = await runtime.decide(obs);
    return {
      decision: result.output,
      info: { tokens: result.tokens, latencyMs: result.latencyMs, model: result.model },
    };
  }
  const result = await runtime.controller.decide(obs);
  return {
    decision: result.decision,
    info: {
      tokens: result.tokens,
      reportedTokens: result.reportedTokens,
      latencyMs: result.latencyMs,
      model: result.model,
      receipt: result.receipt,
      error: result.error,
      concepts: result.concepts,
      infrastructureFailure: result.infrastructureFailure === true || infraError(result.error),
    },
  };
}

async function actionFor(turn, runtime) {
  const state = runtime.report[turn.arm];
  const agent = state.agents[turn.index];
  const obs = world.observation(state, agent);
  let result;
  try {
    result = await getAction(turn.arm, obs, runtime);
  } catch (error) {
    result = { decision: null, info: { error: String(error.message), tokens: 0, infrastructureFailure: true } };
  }
  const { decision, info } = result;
  const record = world.apply(state, agent.id, {decision, info});
  console.log(JSON.stringify({ arm: turn.arm, ...record }));
  fs.appendFileSync(path.join(runtime.out, turn.arm + '.jsonl'), JSON.stringify(record) + '\n');
  persistSummary(runtime.out, runtime.report);
  return record;
}

function checkFailureStreak(runtime, record) {
  runtime.infraStreak = record.infrastructureFailure ? runtime.infraStreak + 1 : 0;
  if (runtime.infraStreak >= 2) {
    throw Error('Two consecutive infrastructure failures: paused without advancing the checkpoint');
  }
}

async function completeRound(runtime, round) {
  const { A, B } = runtime.report;
  const beforeWorld = structuredClone(B);
  world.startRound(A);
  world.startRound(B);
  for (const { index, order } of turnOrder(round, A.agents.length)) {
    for (const arm of order) {
      const record = await actionFor({ arm, index }, runtime);
      checkFailureStreak(runtime, record);
    }
  }
  world.finishRound(A);
  world.finishRound(B);
  const records = B.history.filter(record => record.round === round);
  const tick = await runtime.controller.feedback({ records, world: B, beforeWorld });
  runtime.report.genosTicks.push(tick);
  return tick;
}

function finishedStatus(report) {
  const hasRejections = [...report.A.history, ...report.B.history].some(record => record.error || !record.valid);
  return hasRejections ? 'complete_with_rejections' : 'complete';
}

function updateStatus(report, tick, end) {
  const round = report.A.round;
  if (tick.stopCondition && round !== report.protocol.rounds) {
    report.status = 'stopped_by_genos:' + tick.stopCondition;
  } else if (round === report.protocol.rounds) {
    report.status = finishedStatus(report);
  } else if (round === end) {
    report.status = 'paused_at_round_boundary';
  }
}

async function runRounds(runtime, batch) {
  const { out, report, controller } = runtime;
  const start = report.A.round + 1;
  const end = Math.min(report.protocol.rounds, start + batch - 1);
  try {
    for (let round = start; round <= end; round++) {
      const tick = await completeRound(runtime, round);
      updateStatus(report, tick, end);
      await checkpoint(out, report, controller);
      persistSummary(out, report);
      if (terminal(report.status)) break;
    }
  } catch (error) {
    report.status = 'failed';
    report.error = String(error.stack ?? error);
    persistSummary(out, report);
    throw error;
  } finally {
    atomic(path.join(out, 'genos-receipts.json'), await controller.snapshot());
    persistSummary(out, report);
    console.log('RUN', out, 'STATUS', report.status);
  }
}

function checkedBatch(args, rounds) {
  const batch = Number(args.batch ?? rounds);
  if (!Number.isInteger(batch) || batch < 1) throw Error('Invalid batch');
  return batch;
}

async function prepare(args, out, defaults) {
  if (!args.resume) ensureFresh(out);
  let report = args.resume ? recover(out) : null;
  const config = configFrom(args, report);
  checkConfig(config);
  const batch = checkedBatch(args, config.rounds);
  const decide = config.fixture ? fixtureDecision : defaults.decide;
  const worlds = worldsFor(report, config);
  const controller = await defaults.genos.create({
    agents: worlds.B.agents,
    rounds: config.rounds,
    dbPath: path.join(out, DB_NAME),
    decide,
    restoreId: report?.protocol.genosSession ?? null,
  });
  return { controller, report, config, worlds, decide, batch, out, infraStreak: 0 };
}

async function attachReport(runtime) {
  const { controller, config, worlds, out } = runtime;
  if (runtime.report) {
    if (runtime.report.protocol.genosCommit !== controller.commit) throw Error('GenOS revision changed');
    runtime.report.status = 'running';
    delete runtime.report.error;
  } else {
    runtime.report = makeReport(config, worlds, controller);
    await checkpoint(out, runtime.report, controller);
  }
  persistSummary(out, runtime.report);
}

async function run(args = parseOptions(), dependencies = {}) {
  const defaults = {
    genos: dependencies.genos ?? require('./genos.cjs'),
    decide: dependencies.decide ?? model.decide,
  };
  const out = path.resolve(args.out ?? path.join(__dirname, 'runs', new Date().toISOString().replaceAll(':', '-')));
  fs.mkdirSync(out, { recursive: true });
  const lock = path.join(out, 'run.lock');
  const lockFd = fs.openSync(lock, 'wx');
  let runtime;
  try {
    runtime = await prepare(args, out, defaults);
    await attachReport(runtime);
    await runRounds(runtime, runtime.batch);
    return runtime.report;
  } finally {
    try {
      if (runtime) await runtime.controller.close();
    } finally {
      fs.closeSync(lockFd);
      fs.unlinkSync(lock);
    }
  }
}

module.exports = { run, parseOptions, turnOrder, assertBoundary, PROTOCOL };

if (require.main === module) {
  run().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
