import { readFile } from 'node:fs/promises';
import { connectDatabase } from './database.ts';
import { listMigrationFiles, migrationDirectory, readAppliedMigrations } from './migrations.ts';

const database = connectDatabase();
try {
  const files = await listMigrationFiles();

  await database.transaction(async transaction => {
    await database.query('SELECT pg_advisory_xact_lock(271001)', { transaction });
    await database.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
      { transaction },
    );
    const applied = await readAppliedMigrations(database, transaction);

    for (const file of files) {
      if (applied.has(file)) continue;
      await database.query(await readFile(new URL(file, migrationDirectory), 'utf8'), { transaction });
      await database.query('INSERT INTO schema_migrations (name) VALUES ($1)', { bind: [file], transaction });
    }
  });
  console.log('Migraciones al día.');
} catch {
  console.error('No se pudo aplicar la migración. Comprueba la base de desarrollo y la configuración.');
  process.exitCode = 1;
} finally {
  await database.close();
}
