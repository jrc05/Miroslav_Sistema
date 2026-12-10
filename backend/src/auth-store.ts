import { QueryTypes, type Sequelize } from 'sequelize';
import { hashPassword, verifyPassword } from './password.ts';

export type Role = 'admin' | 'usuario';
export type User = { id: string; username: string; role: Role };
type Credentials = User & { passwordHash: string; active: boolean };

export interface AuthStore {
  findCredentials(username: string): Promise<Credentials | undefined>;
  createSession(hash: string, credentials: Credentials, previousHash?: string): Promise<User | undefined>;
  useSession(hash: string): Promise<User | undefined>;
  deleteSession(hash: string): Promise<void>;
}

export function createAuthStore(database: Sequelize): AuthStore {
  return {
    async findCredentials(username) {
      const [user] = await database.query<Credentials>(
        'SELECT id, username, role, password_hash AS "passwordHash", active FROM app_users WHERE username = $1',
        { bind: [username], type: QueryTypes.SELECT },
      );
      return user;
    },

    async createSession(hash, credentials, previousHash) {
      return database.transaction(async transaction => {
        const [user] = await database.query<User>(
          `SELECT id, username, role FROM app_users
           WHERE id = $1 AND password_hash = $2 AND active
           FOR UPDATE`,
          { bind: [credentials.id, credentials.passwordHash], type: QueryTypes.SELECT, transaction },
        );
        if (!user) return undefined;

        await database.query(
          'DELETE FROM app_sessions WHERE token_hash = $1 OR expires_at <= now() OR idle_until <= now()',
          { bind: [previousHash ?? null], transaction },
        );
        await database.query(
          "INSERT INTO app_sessions VALUES ($1, $2, now() + interval '8 hours', now() + interval '30 minutes')",
          { bind: [hash, user.id], transaction },
        );
        return user;
      });
    },

    async useSession(hash) {
      const [user] = await database.query<User>(
        `UPDATE app_sessions AS s
         SET idle_until = LEAST(s.expires_at, now() + interval '30 minutes')
         FROM app_users AS u
         WHERE s.token_hash = $1 AND s.user_id = u.id AND u.active
           AND s.expires_at > now() AND s.idle_until > now()
         RETURNING u.id, u.username, u.role`,
        { bind: [hash], type: QueryTypes.SELECT },
      );
      return user;
    },

    async deleteSession(hash) {
      await database.query('DELETE FROM app_sessions WHERE token_hash = $1', { bind: [hash] });
    },
  };
}

export function resetAdminPassword(database: Sequelize, username: string, newPassword: string) {
  return database.transaction(async transaction => {
    const [admin] = await database.query<{ id: string; passwordHash: string }>(
      `SELECT id, password_hash AS "passwordHash" FROM app_users
       WHERE username = $1 AND role = 'admin' AND active
       FOR UPDATE`,
      { bind: [username], type: QueryTypes.SELECT, transaction },
    );
    if (!admin) return 'admin-not-found';
    if (await verifyPassword(newPassword, admin.passwordHash)) return 'password-reused';

    await database.query('UPDATE app_users SET password_hash = $2 WHERE id = $1', {
      bind: [admin.id, await hashPassword(newPassword)], transaction,
    });
    await database.query('DELETE FROM app_sessions WHERE user_id = $1', {
      bind: [admin.id], transaction,
    });
    return 'changed';
  });
}
