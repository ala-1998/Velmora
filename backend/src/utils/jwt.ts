import crypto from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';

export interface JwtUserPayload {
  userId: string;
  name: string;
  role: 'ADMIN' | 'CASHIER';
  shiftType?: 'DAY' | 'NIGHT';
}

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : RUNTIME_FALLBACK_SECRET;
}

export function signToken(
  payload: JwtUserPayload,
  expiresIn: SignOptions['expiresIn'] = '16h'
): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyToken(token: string): JwtUserPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Token JWT invalide.');
  }
  const obj = decoded as Record<string, unknown>;
  if (
    typeof obj.userId !== 'string' ||
    typeof obj.name !== 'string' ||
    (obj.role !== 'ADMIN' && obj.role !== 'CASHIER')
  ) {
    throw new Error('Charge utile JWT invalide.');
  }
  return {
    userId: obj.userId,
    name: obj.name,
    role: obj.role,
    shiftType:
      obj.shiftType === 'DAY' || obj.shiftType === 'NIGHT' ? obj.shiftType : undefined,
  };
}
