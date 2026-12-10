import { readdir, stat } from 'node:fs/promises';
import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';

export const migrationDirectory = new URL('../migrations/', import.meta.url);
export const requiredMigrationFiles = [
  '001_acceso_local.sql',
  '002_alta_paciente.sql',
] as const;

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

export function createMigrationReadinessCheck(database: Sequelize, directory = migrationDirectory) {
  return async () => {
    const files = await Promise.all(requiredMigrationFiles.map(name => stat(new URL(name, directory))));
    if (files.some(file => !file.isFile())) {
      throw new Error('El paquete de migraciones está incompleto.');
    }

    const applied = await readAppliedMigrations(database);
    if (!requiredMigrationFiles.every(name => applied.has(name))) {
      throw new Error('Hay migraciones pendientes.');
    }
  };
}
