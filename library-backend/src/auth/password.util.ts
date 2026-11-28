import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';
const KEY_LENGTH = 64;

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plainPassword, salt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}:${salt}:${derived}`;
}

export function isHashedPassword(storedPassword: string): boolean {
  return typeof storedPassword === 'string' && storedPassword.startsWith(`${SCRYPT_PREFIX}:`);
}

export function verifyPassword(plainPassword: string, storedPassword: string): boolean {
  if (!plainPassword || !storedPassword) return false;

  if (isHashedPassword(storedPassword)) {
    const parts = storedPassword.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = scryptSync(plainPassword, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(actualBuf, expectedBuf);
  }

  // Fallback for legacy unhashed rows
  const plainBuf = Buffer.from(plainPassword, 'utf8');
  const storedBuf = Buffer.from(storedPassword, 'utf8');
  if (plainBuf.length !== storedBuf.length) return false;
  return timingSafeEqual(plainBuf, storedBuf);
}
