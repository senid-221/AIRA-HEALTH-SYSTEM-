import crypto from 'node:crypto';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const PHONE_VERIFICATION_TTL_MS = 1000 * 60 * 15;
const SESSION_PREFIX = 'aira.';
const PHONE_TOKEN_PREFIX = 'phv.';

function getSigningSecret(): string {
  const configured = process.env['AUTH_SESSION_SECRET']?.trim();
  if (configured) return configured;
  const seed = `${process.env['SQL_HOST'] ?? ''}:${process.env['SQL_DB_NAME'] ?? ''}:${process.env['SQL_PASSWORD'] ?? ''}:${process.env['GEMINI_API_KEY'] ?? ''}:${process.cwd()}`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function sign(encoded: string): string {
  return crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
}

function verifySignature(encoded: string, signature: string): boolean {
  const expected = sign(encoded);
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

function encodePayload(payload: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodePayload<T>(encoded: string): T | null {
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

/** Hash any secret (passcode or one-time code) with a fresh random salt. */
export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/** Constant-time verification of a secret against a stored "salt:hash" value. */
export function verifySecret(secret: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export const hashPasscode = hashSecret;
export const verifyPasscode = verifySecret;

export interface SessionTokenPayload {
  uid: string;
  userId: number;
  exp: number;
}

export function createSessionToken(payload: Omit<SessionTokenPayload, 'exp'>): string {
  const encoded = encodePayload({ ...payload, exp: Date.now() + SESSION_TTL_MS });
  return `${SESSION_PREFIX}${encoded}.${sign(encoded)}`;
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token.startsWith(SESSION_PREFIX)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  if (!encoded || !signature || !verifySignature(encoded, signature)) return null;

  const parsed = decodePayload<SessionTokenPayload>(encoded);
  if (!parsed?.uid || typeof parsed.userId !== 'number' || parsed.exp < Date.now()) {
    return null;
  }
  return parsed;
}

/**
 * Short-lived proof that a phone number passed OTP verification. Registration
 * requires this token so an unverified phone can never create an account.
 */
export function createPhoneVerificationToken(phone: string): string {
  const encoded = encodePayload({ phone, exp: Date.now() + PHONE_VERIFICATION_TTL_MS });
  return `${PHONE_TOKEN_PREFIX}${encoded}.${sign(encoded)}`;
}

export function verifyPhoneVerificationToken(token: string): string | null {
  if (!token.startsWith(PHONE_TOKEN_PREFIX)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  if (!encoded || !signature || !verifySignature(encoded, signature)) return null;

  const parsed = decodePayload<PhoneVerificationPayload>(encoded);
  if (!parsed?.phone || parsed.exp < Date.now()) return null;
  return parsed.phone;
}

export interface PhoneVerificationPayload {
  phone: string;
  exp: number;
}

/** Opaque, tamper-proof state value for the Google OAuth redirect round-trip. */
export function createOAuthState(): string {
  const encoded = encodePayload({ n: crypto.randomBytes(16).toString('hex'), exp: Date.now() + PHONE_VERIFICATION_TTL_MS });
  return `state.${encoded}.${sign(encoded)}`;
}

export function verifyOAuthState(state: string): boolean {
  if (!state.startsWith('state.')) return false;
  const parts = state.split('.');
  if (parts.length !== 3) return false;
  const [, encoded, signature] = parts;
  if (!encoded || !signature || !verifySignature(encoded, signature)) return false;
  const parsed = decodePayload<{ n?: string; exp: number }>(encoded);
  return Boolean(parsed?.n) && parsed!.exp >= Date.now();
}

