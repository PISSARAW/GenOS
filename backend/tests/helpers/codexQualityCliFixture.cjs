'use strict';

let prompt = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { prompt += chunk; });
process.stdin.on('end', () => {
  const mode = process.argv[2];
  const send = event => process.stdout.write(JSON.stringify(event) + '\n');
  send({ type: 'turn.started' });
  if (mode === 'warning') send({ type: 'item.completed', item: { type: 'error', message: 'Fallback metadata warning.' } });
  if (mode === 'timeout') { setTimeout(() => {}, 10000); return; }
  if (mode === 'tool') { send({ type: 'item.started', item: { type: 'command_execution' } }); return; }
  const content = mode === 'schema' ? '{"answer":false}' : '{"answer":"verified"}';
  send({ type: 'item.completed', item: { type: 'agent_message', text: JSON.stringify({ content }) } });
  if (mode !== 'missing_usage') send({ type: 'turn.completed', usage: {
    input_tokens: 100, output_tokens: mode === 'overrun' ? 100000 : 20, cached_input_tokens: 5 } });
});
