import { input, password } from '@inquirer/prompts';
import { resetAdminPassword } from './auth-store.ts';
import { connectDatabase } from './database.ts';

const database = connectDatabase();

try {
  const username = (await input({ message: 'Usuario administrador que recuperará el acceso' })).trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    console.error('Usa de 3 a 40 caracteres: letras ASCII, números, punto, guion o guion bajo.');
    process.exitCode = 1;
  } else {
    const secret = await password({
      message: 'Nueva contraseña (15 a 128 caracteres)',
      validate: value => (value.length >= 15 && value.length <= 128)
        || 'La contraseña debe tener entre 15 y 128 caracteres.',
    });
    await password({
      message: 'Confirma la nueva contraseña',
      validate: value => value === secret || 'Las contraseñas difieren.',
    });

    const result = await resetAdminPassword(database, username, secret);
    if (result === 'changed') {
      console.log('Contraseña actualizada. Las sesiones anteriores del titular se cerraron.');
    } else {
      console.error(result === 'password-reused'
        ? 'Elige una contraseña diferente de la vigente.'
        : 'No se encontró una cuenta administradora activa con ese usuario.');
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error && error.name === 'ExitPromptError'
    ? 'Recuperación cancelada.'
    : 'No se pudo recuperar el acceso. Comprueba la conexión a PostgreSQL y las migraciones.');
  process.exitCode = 1;
} finally {
  await database.close();
}
