/**
 * Google Cloud OAuth 2.0 (OpenID Connect) sign-in.
 *
 * Uses the authorization-code flow entirely on the server so the client
 * secret never reaches the browser. Configure with:
 *
 *   GOOGLE_CLIENT_ID      OAuth 2.0 client id from Google Cloud Console.
 *   GOOGLE_CLIENT_SECRET  Matching client secret.
 *   GOOGLE_REDIRECT_URI   Optional override. Defaults to
 *                         "<APP_URL>/api/auth/google/callback".
 */

const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export interface GoogleProfile {
  googleId: string;
  email: string;
  fullName: string;
  avatarUrl: string;
}

export function isGoogleConfigured(): boolean {
  return Boolean(process.env['GOOGLE_CLIENT_ID']?.trim() && process.env['GOOGLE_CLIENT_SECRET']?.trim());
}

export function getGoogleRedirectUri(): string {
  const configured = process.env['GOOGLE_REDIRECT_URI']?.trim();
  if (configured) return configured;
  const base = process.env['APP_URL']?.trim().replace(/\/+$/, '') || 'http://localhost:3000';
  return `${base}/api/auth/google/callback`;
}

export function buildGoogleAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env['GOOGLE_CLIENT_ID']!.trim(),
    redirect_uri: getGoogleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
    include_granted_scopes: 'true',
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

interface IdTokenClaims {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

function decodeIdToken(idToken: string): IdTokenClaims {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed ID token.');
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as IdTokenClaims;
}

export class GoogleAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleAuthError';
  }
}

/**
 * Exchanges the authorization code for tokens, server-to-server. Because the
 * ID token is received directly from Google over TLS, its claims are trusted
 * without an additional signature check.
 */
export async function exchangeGoogleCode(code: string): Promise<GoogleProfile> {
  if (!isGoogleConfigured()) {
    throw new GoogleAuthError('Google sign-in is not configured on this server.');
  }

  const body = new URLSearchParams({
    code,
    client_id: process.env['GOOGLE_CLIENT_ID']!.trim(),
    client_secret: process.env['GOOGLE_CLIENT_SECRET']!.trim(),
    redirect_uri: getGoogleRedirectUri(),
    grant_type: 'authorization_code',
  });

  let response: Response;
  try {
    response = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'network error';
    throw new GoogleAuthError(`Could not reach Google: ${reason}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new GoogleAuthError(`Google rejected the sign-in (${response.status}). ${detail.slice(0, 180)}`.trim());
  }

  const tokens = (await response.json()) as { id_token?: string };
  if (!tokens.id_token) {
    throw new GoogleAuthError('Google did not return an identity token.');
  }

  const claims = decodeIdToken(tokens.id_token);
  if (!claims.sub) {
    throw new GoogleAuthError('Google identity token is missing a subject id.');
  }

  return {
    googleId: claims.sub,
    email: claims.email ?? '',
    fullName: claims.name?.trim() || claims.email?.split('@')[0] || 'AIRA User',
    avatarUrl: claims.picture ?? '',
  };
}
