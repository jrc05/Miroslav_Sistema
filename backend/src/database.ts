import { Sequelize } from 'sequelize';

export function connectDatabase() {
  const { POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD } = process.env;
  if (!POSTGRES_DB || !POSTGRES_USER || !POSTGRES_PASSWORD) {
    throw new Error('Configura POSTGRES_DB, POSTGRES_USER y POSTGRES_PASSWORD en el .env de la raíz.');
  }

  return new Sequelize(POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, {
    dialect: 'postgres',
    host: '127.0.0.1',
    port: 5433,
    logging: false,
    dialectOptions: { connectionTimeoutMillis: 2000, query_timeout: 2000 },
    pool: { acquire: 3000, max: 5 },
  });
}
