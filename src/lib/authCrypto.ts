import crypto from 'crypto';

export const ALLOWED_ADMIN_DOMAIN = '@mudasirtraders.com';
export const DASHBOARD_UNLOCK_COOKIE = 'dashboard-unlocked';
export const DASHBOARD_UNLOCK_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export function isAllowedAdminEmail(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase().endsWith(ALLOWED_ADMIN_DOMAIN);
}

function getSigningSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.DASHBOARD_PASSWORD;
  if (!secret) {
    throw new Error('NEXTAUTH_SECRET must be configured for token signing');
  }
  return secret;
}

/**
 * Creates an HMAC-SHA256 signed token with expiration timestamp for the secondary dashboard lock.
 */
export function createDashboardUnlockToken(
  ttlSeconds = DASHBOARD_UNLOCK_TTL_SECONDS
): string {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `unlocked:${expiresAt}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed dashboard unlock token using constant-time comparison.
 */
export function verifyDashboardUnlockToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payload, providedSig] = parts;
  const payloadParts = payload.split(':');
  if (payloadParts.length !== 2 || payloadParts[0] !== 'unlocked') return false;

  const expiresAt = Number(payloadParts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  let expectedSig: string;
  try {
    expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(payload)
      .digest('hex');
  } catch {
    return false;
  }

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Constant-time string comparison for secrets/passwords.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}
