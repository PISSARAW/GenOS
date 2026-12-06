'use strict';

const research = require('../services/daemon/research/daemonResearchService');

async function list(req, res, next) {
  try { res.json({ episodes: await research.list(req.db, req.params.id) }); }
  catch (error) { next(error); }
}

async function authorize(req, res) {
  try {
    const result = await research.authorize(req.db, { ...req.body, id: req.params.researchId, territoryId: req.params.id });
    res.status(result.authorized ? 200 : 409).json(result);
  } catch (error) { res.status(400).json({ authorized: false, reason: error.message }); }
}

async function execute(req, res) {
  try {
    const episode = await research.get(req.db, req.params.researchId);
    if (!episode || episode.territory_id !== req.params.id) return res.status(404).json({ error: 'research-not-found' });
    const result = await research.execute(req.db, { id: episode.id });
    res.status(['SOURCED', 'CONTESTED', 'INSUFFICIENT', 'SOURCE_CHANGED'].includes(result.status) ? 200 : 409).json(result);
  } catch (error) { res.status(409).json({ executed: false, reason: error.message }); }
}

module.exports = { list, authorize, execute };
