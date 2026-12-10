import { randomUUID } from 'node:crypto';
import { input, password } from '@inquirer/prompts';
import { QueryTypes } from 'sequelize';
import { connectDatabase } from './database.ts';
import { hashPassword } from './password.ts';

const database = connectDatabase();
try {
  const username = (await input({ message: 'Usuario del titular', default: 'titular' })).trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new Error('Usa de 3 a 40 caracteres entre letras ASCII, números, punto, guion y guion bajo.');
  }

  const secret = await password({ message: 'Contraseña del titular (mínimo 15 caracteres)' });
  if (secret.length < 15 || secret.length > 128) {
    throw new Error('La contraseña debe tener entre 15 y 128 caracteres.');
  }
  const confirmation = await password({ message: 'Confirma la contraseña' });
  if (secret !== confirmation) throw new Error('Las contraseñas difieren.');

  const hash = await hashPassword(secret);
  await database.transaction(async transaction => {
    await database.query('SELECT pg_advisory_xact_lock(271002)', { transaction });
    const [admin] = await database.query<{ id: string }>(
      "SELECT id FROM app_users WHERE role = 'admin' LIMIT 1",
      { type: QueryTypes.SELECT, transaction },
    );
    if (admin) throw new Error('Ya existe una cuenta administradora.');
    await database.query(
      "INSERT INTO app_users (id, username, password_hash, role) VALUES ($1, $2, $3, 'admin')",
      { bind: [randomUUID(), username, hash], transaction },
    );
  });

  console.log('Cuenta del titular creada.');
} catch (error) {
  const message = error instanceof Error && error.constructor === Error ? error.message : 'Comprueba PostgreSQL y ejecuta npm run db:migrate.';
  console.error(message);
  process.exitCode = 1;
} finally {
  await database.close();
}
