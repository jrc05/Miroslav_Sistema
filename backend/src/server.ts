import { createApp } from './app.ts';
import { createAuthStore } from './auth-store.ts';
import { connectDatabase } from './database.ts';
import { createMigrationReadinessCheck } from './migrations.ts';
import { createPatientStore } from './patient-store.ts';

const port = Number(process.env.PORT ?? '3000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT debe ser un puerto entero entre 1 y 65535.');
}

const origin = 'http://127.0.0.1:' + port;
const database = connectDatabase();
const checkDatabase = await createMigrationReadinessCheck(database);
const app = createApp(
  checkDatabase,
  { store: createAuthStore(database), origin },
  createPatientStore(database),
);

const server = app.listen(port, '127.0.0.1', () => {
  console.log('Miroslav API en http://127.0.0.1:' + port);
});

function stop() {
  server.close(async () => {
    try {
      await database.close();
    } catch {
      console.error('No se pudo cerrar correctamente la conexión con PostgreSQL.');
      process.exitCode = 1;
    }
  });
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
