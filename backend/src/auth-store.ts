import { QueryTypes, type Sequelize } from 'sequelize';

export type Role = 'admin' | 'usuario';
export type User = { id: string; username: string; role: Role };
type Credentials = User & { passwordHash: string; active: boolean };

export interface AuthStore {
  findCredentials(username: string): Promise<Credentials | undefined>;
  createSession(hash: string, userId: string, previousHash?: string): Promise<void>;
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

    async createSession(hash, userId, previousHash) {
      await database.transaction(async transaction => {
        await database.query(
          'DELETE FROM app_sessions WHERE token_hash = $1 OR expires_at <= now() OR idle_until <= now()',
          { bind: [previousHash ?? null], transaction },
        );
        await database.query(
          "INSERT INTO app_sessions VALUES ($1, $2, now() + interval '8 hours', now() + interval '30 minutes')",
          { bind: [hash, userId], transaction },
        );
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
