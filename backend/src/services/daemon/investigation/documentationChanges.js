'use strict';

const eventLog = require('../daemonEventLog');

function changedFiles(event) {
  if (!['TERRITORY_FILE_CHANGED', 'TERRITORY_COMMIT'].includes(event.event_type)) return [];
  const payload = eventLog.parsePayload(event);
  return [payload.file, ...(Array.isArray(payload.files) ? payload.files : []),
    ...(Array.isArray(payload.changedFiles) ? payload.changedFiles : [])].filter(file => typeof file === 'string');
}

function documentationUpdated(context, paths) {
  const events = context.events || [];
  const source = events.findLastIndex(event => changedFiles(event).includes(paths.source));
  const documentation = events.findLastIndex(event => changedFiles(event).includes(paths.documentation));
  if (source >= 0 || documentation >= 0) return documentation >= 0 && documentation >= source;
  return (context.files || []).includes(paths.documentation);
}

module.exports = { documentationUpdated };
