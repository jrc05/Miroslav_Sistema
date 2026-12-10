import { readdir } from 'node:fs/promises';
import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';

export const migrationDirectory = new URL('../migrations/', import.meta.url);

export async function listMigrationFiles() {
  const files = await readdir(migrationDirectory);
  return files.filter(name => /^\d+_[a-z_]+\.sql$/.test(name)).sort();
}

export async function readAppliedMigrations(database: Sequelize, transaction?: Transaction) {
  const rows = await database.query<{ name: string }>('SELECT name FROM schema_migrations', {
    type: QueryTypes.SELECT, transaction,
  });
  return new Set(rows.map(row => row.name));
}

export async function createMigrationReadinessCheck(database: Sequelize) {
  const required = await listMigrationFiles();
  return async () => {
    const applied = await readAppliedMigrations(database);
    if (!required.every(name => applied.has(name))) {
      throw new Error('Hay migraciones pendientes.');
    }
  };
}
