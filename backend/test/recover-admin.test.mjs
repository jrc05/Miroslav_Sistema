import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resetAdminPassword } from '../dist/auth-store.js';
import { hashPassword } from '../dist/password.js';

test('la recuperación rechaza la contraseña vigente y conserva las sesiones', async () => {
  const currentPassword = 'contrasena sintetica inicial';
  const currentHash = await hashPassword(currentPassword);
  const transaction = {};
  const database = {
    async transaction(run) { return run(transaction); },
    async query(sql, options) {
      assert.match(sql.trim(), /^SELECT\b/);
      assert.match(sql, /FOR UPDATE/);
      assert.deepEqual(options.bind, ['titular']);
      assert.equal(options.transaction, transaction);
      return [{ id: 'titular-de-prueba', passwordHash: currentHash }];
    },
  };

  assert.equal(await resetAdminPassword(database, 'titular', currentPassword), 'password-reused');
});
