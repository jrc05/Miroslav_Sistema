import { once } from 'node:events';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { createAuthRouter, requireRole, requireSession } from '../dist/auth.js';
import { hashPassword } from '../dist/password.js';

test('inicio, permisos y revocación de sesión', async t => {
  const sessions = new Map();
  const users = {
    titular: { id: '1', username: 'titular', role: 'admin' },
    recepcion: { id: '2', username: 'recepcion', role: 'usuario' },
  };
  const password = 'desarrollo sintetico';
  const passwordHash = await hashPassword(password);
  let credentialsChanged = false;
  const store = {
    async findCredentials(name) {
      return Object.hasOwn(users, name) ? { ...users[name], passwordHash, active: true } : undefined;
    },
    async createSession(hash, credentials, previousHash) {
      if (credentialsChanged) return undefined;
      const user = Object.values(users).find(user => user.id === credentials.id);
      sessions.delete(previousHash);
      sessions.set(hash, user);
      return user;
    },
    async useSession(hash) { return sessions.get(hash); },
    async deleteSession(hash) { sessions.delete(hash); },
  };

  const app = express();
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  app.use('/auth', createAuthRouter(store, origin));
  app.get('/admin-test', requireSession(store), requireRole('admin'), (_request, response) => response.sendStatus(204));
  const request = (path, options) => fetch(origin + path, options);
  const login = (username, secret, source = origin, cookie = '') => request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: source, Cookie: cookie },
    body: JSON.stringify({ username, password: secret }),
  });

  assert.equal((await request('/auth/me')).status, 401);
  assert.equal((await login('titular', password, 'http://otra-web.local')).status, 403);
  const unknown = await login('ausente', password);
  const invalid = await login('titular', 'clave incorrecta');
  assert.equal(unknown.status, 401);
  assert.equal(invalid.status, 401);
  assert.deepEqual(await unknown.json(), await invalid.json());

  const signedIn = await login('titular', password);
  assert.equal(signedIn.status, 200);
  assert.deepEqual(await signedIn.json(), users.titular);
  const header = signedIn.headers.get('set-cookie');
  assert.match(header, /HttpOnly/);
  assert.match(header, /SameSite=Strict/);
  const firstCookie = header.split(';')[0];
  assert.ok(!sessions.has(firstCookie.split('=')[1]));
  const renewed = await login('titular', password, origin, firstCookie);
  assert.equal(renewed.status, 200);
  const cookie = renewed.headers.get('set-cookie').split(';')[0];

  assert.equal((await request('/auth/me', { headers: { Cookie: firstCookie } })).status, 401);
  assert.equal((await request('/admin-test', { headers: { Cookie: cookie } })).status, 204);
  const profile = await request('/auth/me', { headers: { Cookie: cookie } });
  assert.deepEqual(await profile.json(), users.titular);

  const limited = await login('recepcion', password);
  assert.equal(limited.status, 200);
  const limitedCookie = limited.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/admin-test', { headers: { Cookie: limitedCookie } })).status, 403);

  assert.equal((await request('/auth/logout', { method: 'POST', headers: { Origin: origin, Cookie: cookie } })).status, 204);
  assert.equal((await request('/auth/me', { headers: { Cookie: cookie } })).status, 401);
  credentialsChanged = true;
  const staleLogin = await login('titular', password);
  assert.equal(staleLogin.status, 401);
  assert.equal(staleLogin.headers.get('set-cookie'), null);
  for (let attempt = 0; attempt < 7; attempt++) {
    assert.equal((await login('titular', '')).status, 401);
  }
  assert.equal((await login('titular', password)).status, 429);
});
