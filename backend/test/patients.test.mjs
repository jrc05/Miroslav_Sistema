import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { createPatientsRouter } from '../dist/patients.js';

test('alta y consulta protegidas de la ficha básica', async t => {
  const token = 'a'.repeat(64);
  const hash = createHash('sha256').update(token).digest('hex');
  const user = { id: 'autor-de-prueba', username: 'recepcion', role: 'usuario' };
  const id = '00000000-0000-4000-8000-000000000001';
  let saved;
  const store = {
    async create(patient, createdBy) {
      assert.equal(createdBy, user.id);
      if (saved?.cui === patient.cui) return undefined;
      saved = { id, expediente: '1', ...patient };
      return saved;
    },
    async findById(patientId) { return patientId === id ? saved : undefined; },
  };
  const auth = { async useSession(value) { return value === hash ? user : undefined; } };
  const app = express();
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  app.use('/patients', createPatientsRouter(store, auth, origin));

  const base = origin + '/patients';
  const cookie = 'miroslav_session=' + token;
  const patient = { nombreCompleto: '  Paciente de prueba  ', cui: '0000000000001', telefonoPrincipal: '+502 0000-0000' };
  const post = (body, session = cookie, source = origin) => fetch(base, {
    method: 'POST',
    headers: { Cookie: session, Origin: source, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  assert.equal((await post(patient, '')).status, 401);
  assert.equal((await post(patient, cookie, 'http://otro.local')).status, 403);
  for (const campo of Object.keys(patient)) {
    const { [campo]: _unused, ...incomplete } = patient;
    const invalid = await post(incomplete);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).campo, campo);
  }
  const created = await post(patient);
  assert.equal(created.status, 201);
  assert.equal(created.headers.get('location'), '/patients/' + id);
  assert.equal(created.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await created.json(), {
    id, expediente: '1', nombreCompleto: 'Paciente de prueba', cui: '0000000000001', telefonoPrincipal: '+50200000000',
  });

  assert.equal((await post(patient)).status, 409);
  assert.equal((await fetch(base + '/' + id)).status, 401);
  const consulted = await fetch(base + '/' + id, { headers: { Cookie: cookie } });
  assert.equal(consulted.status, 200);
  assert.deepEqual(await consulted.json(), saved);
  assert.equal((await fetch(base + '/malformado', { headers: { Cookie: cookie } })).status, 400);
  assert.equal((await fetch(base + '/00000000-0000-4000-8000-000000000002', { headers: { Cookie: cookie } })).status, 404);
});
