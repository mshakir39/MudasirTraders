import crypto from 'crypto';
import type { Db } from 'mongodb';

const IDEMPOTENCY_COLLECTION = 'idempotencyKeys';
let ttlIndexEnsured = false;

export interface IdempotencyDoc {
  _id: string;
  status: 'processing' | 'completed';
  responsePayload?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

export type AcquireLockResult =
  | { acquired: true }
  | {
      acquired: false;
      completed: true;
      responsePayload?: Record<string, unknown>;
    }
  | { acquired: false; completed: false };

/**
 * Builds a deterministic, collision-resistant idempotency key for invoice submissions.
 * Prefers an explicit client key (header or body), falling back to a SHA-256 fingerprint
 * of the core invoice fields so accidental double-clicks collide cleanly across instances.
 */
export function buildInvoiceIdempotencyKey(
  headerKey: string | null | undefined,
  bodyKey: unknown,
  payload: {
    customerName?: string;
    customerContactNumber?: string;
    receivedAmount?: unknown;
    productDetail?: unknown;
  }
): string {
  const explicit =
    (typeof headerKey === 'string' && headerKey.trim()) ||
    (typeof bodyKey === 'string' && bodyKey.trim());

  if (explicit) {
    return `inv:key:${explicit.slice(0, 128)}`;
  }

  const fingerprintSource = JSON.stringify({
    customerName: String(payload.customerName || '').trim().toLowerCase(),
    customerContactNumber: String(payload.customerContactNumber || '').trim(),
    receivedAmount: Number(payload.receivedAmount || 0),
    productDetail: Array.isArray(payload.productDetail)
      ? payload.productDetail
      : [],
  });

  const digest = crypto
    .createHash('sha256')
    .update(fingerprintSource)
    .digest('hex');

  return `inv:fp:${digest}`;
}

async function ensureTtlIndex(db: Db): Promise<void> {
  if (ttlIndexEnsured) return;
  try {
    await db
      .collection<IdempotencyDoc>(IDEMPOTENCY_COLLECTION)
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    ttlIndexEnsured = true;
  } catch (err) {
    console.warn('Could not ensure idempotency TTL index:', err);
  }
}

/**
 * Acquires a distributed MongoDB lock for the given idempotency key.
 * Duplicate keys return either the stored completed response or a 409-in-progress signal.
 */
export async function acquireIdempotencyLock(
  db: Db,
  key: string,
  ttlSeconds = 60
): Promise<AcquireLockResult> {
  await ensureTtlIndex(db);
  const collection = db.collection<IdempotencyDoc>(IDEMPOTENCY_COLLECTION);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

  try {
    await collection.insertOne({
      _id: key,
      status: 'processing',
      createdAt: now,
      updatedAt: now,
      expiresAt,
    });
    return { acquired: true };
  } catch (err: any) {
    if (err?.code === 11000) {
      const existing = await collection.findOne({ _id: key });
      if (existing && existing.expiresAt <= now) {
        // Expired lock not yet reaped by MongoDB TTL monitor — replace atomically
        const replaced = await collection.findOneAndUpdate(
          { _id: key, expiresAt: { $lte: now } },
          {
            $set: {
              status: 'processing',
              updatedAt: now,
              expiresAt,
            },
            $unset: { responsePayload: '' },
          }
        );
        if (replaced) {
          return { acquired: true };
        }
      }

      if (existing?.status === 'completed') {
        return {
          acquired: false,
          completed: true,
          responsePayload: existing.responsePayload,
        };
      }
      return { acquired: false, completed: false };
    }
    throw err;
  }
}

export async function completeIdempotencyLock(
  db: Db,
  key: string,
  responsePayload: Record<string, unknown>,
  retentionSeconds = 120
): Promise<void> {
  const now = new Date();
  await db.collection<IdempotencyDoc>(IDEMPOTENCY_COLLECTION).updateOne(
    { _id: key },
    {
      $set: {
        status: 'completed',
        responsePayload,
        updatedAt: now,
        expiresAt: new Date(now.getTime() + retentionSeconds * 1000),
      },
    }
  );
}

export async function releaseIdempotencyLock(
  db: Db,
  key: string
): Promise<void> {
  await db
    .collection<IdempotencyDoc>(IDEMPOTENCY_COLLECTION)
    .deleteOne({ _id: key, status: 'processing' });
}
