import { Sequelize } from 'sequelize';
import { createApp } from './app.ts';

const { POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, PORT = '3000' } = process.env;
const port = Number(PORT);

if (!POSTGRES_DB || !POSTGRES_USER || !POSTGRES_PASSWORD) {
  throw new Error('Configura POSTGRES_DB, POSTGRES_USER y POSTGRES_PASSWORD en el .env de la raíz.');
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT debe ser un puerto entero entre 1 y 65535.');
}

const database = new Sequelize(POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, {
  dialect: 'postgres',
  host: '127.0.0.1',
  port: 5433,
  logging: false,
  dialectOptions: { connectionTimeoutMillis: 2000, query_timeout: 2000 },
  pool: { acquire: 3000, max: 5 },
});

const app = createApp(async () => {
  await database.authenticate();
});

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
