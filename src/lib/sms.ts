/**
 * Generic HTTP SMS gateway client.
 *
 * The provider is described entirely by environment variables so any
 * REST/SMPP-over-HTTP gateway (Africa's Talking, Pindo, Twilio-compatible,
 * local aggregator, ...) can be plugged in without code changes:
 *
 *   SMS_API_URL        Gateway endpoint that accepts a single SMS per request.
 *   SMS_API_KEY        Credential token / API key.
 *   SMS_SENDER_ID      Alphanumeric sender or short code shown to the patient.
 *   SMS_METHOD         HTTP method (default POST).
 *   SMS_AUTH_HEADER    Header carrying the credential (default "Authorization").
 *   SMS_AUTH_PREFIX    Prefix before the key (default "Bearer "; use "" for raw key).
 *   SMS_PHONE_FIELD    Body field for the destination (default "to").
 *   SMS_MESSAGE_FIELD  Body field for the text (default "message").
 *   SMS_SENDER_FIELD   Body field for the sender (default "sender").
 *   SMS_EXTRA_PARAMS   Optional JSON object merged into the request body.
 *   SMS_DEV_MODE       "true" forces console-only delivery even if keys exist.
 */

export interface SmsSendResult {
  delivered: boolean;
  provider: string;
  /** True when the message was only printed to the server console. */
  dev: boolean;
}

const requiredConfigKeys = ['SMS_API_URL', 'SMS_API_KEY'] as const;

export function isSmsConfigured(): boolean {
  if (process.env['SMS_DEV_MODE'] === 'true') return false;
  return requiredConfigKeys.every((key) => Boolean(process.env[key]?.trim()));
}

function readConfig() {
  let extra: Record<string, unknown> = {};
  const rawExtra = process.env['SMS_EXTRA_PARAMS']?.trim();
  if (rawExtra) {
    try {
      const parsed = JSON.parse(rawExtra);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        extra = parsed as Record<string, unknown>;
      }
    } catch {
      console.warn('SMS_EXTRA_PARAMS is not valid JSON and was ignored.');
    }
  }

  return {
    url: process.env['SMS_API_URL']!.trim(),
    apiKey: process.env['SMS_API_KEY']!.trim(),
    sender: process.env['SMS_SENDER_ID']?.trim() ?? '',
    method: (process.env['SMS_METHOD']?.trim() || 'POST').toUpperCase(),
    authHeader: process.env['SMS_AUTH_HEADER']?.trim() || 'Authorization',
    authPrefix: process.env['SMS_AUTH_PREFIX'] ?? 'Bearer ',
    phoneField: process.env['SMS_PHONE_FIELD']?.trim() || 'to',
    messageField: process.env['SMS_MESSAGE_FIELD']?.trim() || 'message',
    senderField: process.env['SMS_SENDER_FIELD']?.trim() || 'sender',
    extra,
  };
}

export class SmsDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SmsDeliveryError';
  }
}

/**
 * Sends a single SMS. When the gateway is not configured (or SMS_DEV_MODE is
 * on) the message is logged to the server console so the app stays usable
 * during local development.
 */
export async function sendSms(to: string, message: string): Promise<SmsSendResult> {
  if (!isSmsConfigured()) {
    console.log(`[SMS:dev] Would send to ${to}: ${message}`);
    return { delivered: false, provider: 'console', dev: true };
  }

  const config = readConfig();
  const body: Record<string, unknown> = {
    ...config.extra,
    [config.phoneField]: to,
    [config.messageField]: message,
  };
  if (config.sender) {
    body[config.senderField] = config.sender;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    [config.authHeader]: `${config.authPrefix}${config.apiKey}`,
  };

  let response: Response;
  try {
    response = await fetch(config.url, {
      method: config.method,
      headers,
      body: config.method === 'GET' ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'network error';
    throw new SmsDeliveryError(`SMS gateway unreachable: ${reason}`);
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new SmsDeliveryError(
      `SMS gateway rejected the request (${response.status}). ${detail.slice(0, 180)}`.trim(),
    );
  }

  return { delivered: true, provider: new URL(config.url).host, dev: false };
}
