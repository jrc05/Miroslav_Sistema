const { once } = require('node:events');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createApp } = require('../dist/app.js');

test('el proceso responde y la disponibilidad refleja el estado de PostgreSQL', async () => {
  let databaseAvailable = true;
  const app = createApp(async () => {
    if (!databaseAvailable) throw new Error('detalle interno del conector');
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;

    const health = await fetch(url + '/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });

    const ready = await fetch(url + '/ready');
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready' });

    databaseAvailable = false;
    const unavailable = await fetch(url + '/ready');
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { status: 'unavailable' });

    const running = await fetch(url + '/health');
    assert.equal(running.status, 200);
    await running.json();
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
