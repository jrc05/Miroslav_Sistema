const { once } = require('node:events');
const { copyFile, mkdtemp, rm, rmdir } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, sep } = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createApp } = require('../dist/app.js');
const {
  createMigrationReadinessCheck,
  listMigrationFiles,
  migrationDirectory,
  requiredMigrationFiles,
} = require('../dist/migrations.js');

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

test('readiness exige todas las migraciones registradas y se recupera sin reiniciar', async () => {
  assert.deepEqual(await listMigrationFiles(), [...requiredMigrationFiles]);
  let registeredMigrations;
  let databaseAvailable = true;
  const checkDatabase = createMigrationReadinessCheck({
    async query(sql) {
      assert.equal(sql, 'SELECT name FROM schema_migrations');
      if (!databaseAvailable) throw new Error('PostgreSQL no disponible');
      if (!registeredMigrations) throw new Error('schema_migrations no existe');
      return registeredMigrations.map(name => ({ name }));
    },
  });
  const server = createApp(checkDatabase).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    async function assertReady(status, bodyStatus) {
      const response = await fetch(url + '/ready');
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), { status: bodyStatus });
    }

    await assertReady(503, 'unavailable');

    registeredMigrations = ['001_acceso_local.sql', '999_extra.sql'];
    await assertReady(503, 'unavailable');

    registeredMigrations.push('002_alta_paciente.sql');
    await assertReady(200, 'ready');

    databaseAvailable = false;
    await assertReady(503, 'unavailable');
    const health = await fetch(url + '/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok' });

    databaseAvailable = true;
    await assertReady(200, 'ready');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

const incompletePackages = [
  { scenario: 'la carpeta de migraciones del paquete está vacía', files: [] },
  { scenario: 'al paquete le falta la migración 002', files: ['001_acceso_local.sql'] },
];

for (const { scenario, files } of incompletePackages) {
  test(`/ready devuelve 503 cuando ${scenario}`, async t => {
    const directory = await mkdtemp(join(tmpdir(), 'miroslav-migrations-'));
    const packageDirectory = pathToFileURL(directory + sep);
    t.after(async () => {
      await Promise.all(files.map(name => rm(new URL(name, packageDirectory), { force: true })));
      await rmdir(directory);
    });
    await Promise.all(files.map(name => copyFile(
      new URL(name, migrationDirectory),
      new URL(name, packageDirectory),
    )));

    const checkDatabase = createMigrationReadinessCheck({
      async query(sql) {
        assert.equal(sql, 'SELECT name FROM schema_migrations');
        return requiredMigrationFiles.map(name => ({ name }));
      },
    }, packageDirectory);
    const server = createApp(checkDatabase).listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const url = 'http://127.0.0.1:' + server.address().port;

      const ready = await fetch(url + '/ready');
      assert.equal(ready.status, 503);
      assert.deepEqual(await ready.json(), { status: 'unavailable' });

      const health = await fetch(url + '/health');
      assert.equal(health.status, 200);
      assert.deepEqual(await health.json(), { status: 'ok' });
    } finally {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  });
}
