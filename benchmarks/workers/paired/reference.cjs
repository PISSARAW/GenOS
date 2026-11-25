'use strict';

const { isDeepStrictEqual } = require('node:util');

function subsetExists(input) {
  let reachable = new Set([0]);
  for (const value of input.values) reachable = new Set([...reachable, ...[...reachable].map(sum => sum + value)]);
  return reachable.has(input.target);
}

function witness(input, answer) {
  if (answer?.found !== subsetExists(input)) return false;
  if (!answer.found) return answer.indices === null && answer.sum === null;
  const indices = answer.indices;
  if (!Array.isArray(indices) || new Set(indices).size !== indices.length) return false;
  if (indices.some(index => !Number.isInteger(index) || index < 0 || index >= input.values.length)) return false;
  return indices.reduce((sum, index) => sum + input.values[index], 0) === input.target
    && answer.sum === input.target;
}

function schedule(input) {
  const slots = Array.from({ length: input.machines }, (_, machine) => ({ machine, jobs: [], load: 0 }));
  const jobs = [...input.jobs].sort((a, b) => b.duration - a.duration || a.id.localeCompare(b.id, 'en'));
  for (const job of jobs) {
    const index = slots.map(slot => slot.load).indexOf(Math.min(...slots.map(slot => slot.load)));
    slots[index].jobs.push(job.id);
    slots[index].load += job.duration;
  }
  return { assignments: slots, makespan: Math.max(...slots.map(slot => slot.load)) };
}

function scout(input) {
  const matches = [];
  for (const source of input.sources) {
    for (const term of input.terms) {
      const offset = source.text.indexOf(term);
      if (offset >= 0) matches.push({ sourceRef: source.sourceRef, term, offset });
    }
  }
  return { matches };
}

function synthesis(input) {
  const claims = [...new Set(input.sources.map(row => row.claim))];
  const disagreements = claims.flatMap(claim => {
    const rows = input.sources.filter(row => row.claim === claim);
    if (new Set(rows.map(row => row.position)).size < 2) return [];
    return [{ claim, positions: rows.map(row => ({ source: row.sourceRef, position: row.position })) }];
  });
  return { sources: input.sources.map(row => row.sourceRef), disagreements };
}

function forensic(input) {
  const edges = input.events.filter(event => event.causedBy).map(event => {
    const parent = input.events.find(row => row.id === event.causedBy.eventId);
    return { from: parent.id, to: event.id, relation: 'declared_cause',
      evidence: [parent.sourceRef, event.sourceRef, event.causedBy.receiptRef] };
  });
  return { causalChain: edges };
}

function creative(input) {
  const rows = input.dimensions.reduce((parts, dimension) => parts.flatMap(row =>
    dimension.options.map(option => [...row, { dimension: dimension.name, option }])), [[]]);
  const ranked = rows.map(parts => {
    const evidence = input.evidence.filter(ref => input.goal.toLowerCase().includes(ref.goalCue.toLowerCase())
      && parts.some(part => part.dimension === ref.dimension && part.option === ref.option));
    return { text: parts.map(part => `${part.dimension}: ${part.option}`).join('; '),
      score: evidence.length, references: [...new Set(evidence.map(ref => ref.sourceRef))] };
  }).sort((a, b) => b.score - a.score || a.text.localeCompare(b.text, 'en'));
  return { candidate: ranked[0].text, alternatives: ranked.slice(1).map(row => row.text),
    selectedEvidence: ranked[0].references, assumptions: input.assumptions, falsificationTest: input.falsificationTest };
}

function teaching(input, answer) {
  const indices = input.learnerIndices;
  const values = input.procedure.parameters.values;
  const valid = new Set(indices).size === indices.length
    && indices.every(index => Number.isInteger(index) && index >= 0 && index < values.length);
  const sum = valid ? indices.reduce((total, index) => total + values[index], 0) : null;
  return witness(input.procedure.parameters, answer?.demonstration)
    && isDeepStrictEqual(answer.prerequisites, input.prerequisites)
    && isDeepStrictEqual(answer.transferCheck, { passed: valid && sum === input.procedure.parameters.target,
      learnerSum: sum, validIndices: valid });
}

module.exports = { witness, schedule, scout, synthesis, forensic, creative, teaching };
