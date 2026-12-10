import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const keyLength = 64;
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const encodedPattern = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{128})$/;
const dummyHash = 'scrypt-v1:' + '0'.repeat(32) + ':' + '0'.repeat(128);

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, scryptOptions, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return 'scrypt-v1:' + salt.toString('hex') + ':' + key.toString('hex');
}

export async function verifyPassword(password: string, stored?: string) {
  const match = stored ? encodedPattern.exec(stored) : null;
  const [, salt, key] = match ?? encodedPattern.exec(dummyHash)!;
  const actual = await derive(password, Buffer.from(salt, 'hex'));
  return timingSafeEqual(actual, Buffer.from(key, 'hex')) && match !== null;
}
