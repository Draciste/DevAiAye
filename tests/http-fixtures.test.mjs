import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, get } from 'node:http';
import test from 'node:test';
import { closeHttpFixture } from './fixtures/close-http-server.mjs';

test('fixture shutdown releases a client that is still receiving a response', async () => {
  const server = createServer((_request, response) => {
    response.write('still open');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const request = get({ host: '127.0.0.1', port: server.address().port, agent: false });
  let watchdog;
  let clientHadToClose = false;
  try {
    const [response] = await once(request, 'response');
    await once(response, 'data');
    const ended = new Promise(resolve => response.once('close', resolve));
    watchdog = setTimeout(() => {
      clientHadToClose = true;
      request.destroy();
    }, 2000);
    await Promise.all([closeHttpFixture(server), ended]);
    assert.equal(clientHadToClose, false, 'shutdown depended on the client disconnecting');
    assert.equal(server.listening, false);
  } finally {
    clearTimeout(watchdog);
    request.destroy();
    if (server.listening) await closeHttpFixture(server);
  }
});
