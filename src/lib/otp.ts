import crypto from 'node:crypto';

/** One-time-passcode policy shared by the API routes. */
export const OTP_CONFIG = {
  length: 6,
  ttlMs: 1000 * 60 * 5,
  resendCooldownMs: 1000 * 45,
  maxAttempts: 5,
} as const;

/** Cryptographically random numeric one-time passcode. */
export function generateOtpCode(): string {
  const max = 10 ** OTP_CONFIG.length;
  return String(crypto.randomInt(0, max)).padStart(OTP_CONFIG.length, '0');
}

export function buildOtpMessage(code: string): string {
  return `AIRA Health verification code: ${code}. It expires in ${Math.round(
    OTP_CONFIG.ttlMs / 60000,
  )} minutes. Never share this code with anyone.`;
}

export function normalizeOtpCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, OTP_CONFIG.length);
}
