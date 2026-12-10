import { readdir, readFile } from 'node:fs/promises';
import { QueryTypes } from 'sequelize';
import { connectDatabase } from './database.ts';

const database = connectDatabase();
try {
  const directory = new URL('../migrations/', import.meta.url);
  const files = (await readdir(directory)).filter(name => /^\d+_[a-z_]+\.sql$/.test(name)).sort();

  await database.transaction(async transaction => {
    await database.query('SELECT pg_advisory_xact_lock(271001)', { transaction });
    await database.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
      { transaction },
    );
    const current = await database.query<{ name: string }>('SELECT name FROM schema_migrations', {
      type: QueryTypes.SELECT, transaction,
    });
    const applied = new Set(current.map(row => row.name));

    for (const file of files) {
      if (applied.has(file)) continue;
      await database.query(await readFile(new URL(file, directory), 'utf8'), { transaction });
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
