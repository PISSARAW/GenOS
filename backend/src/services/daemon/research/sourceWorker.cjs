'use strict';

const { collect } = require('./sourceTransport');

process.once('message', async job => {
  try {
    const result = await collect(job);
    process.send({ result }, () => process.disconnect());
  } catch (error) { process.send({ error: error.message }, () => process.disconnect()); }
});
