/** @jest-environment node */
import { describe, expect, it } from '@jest/globals';
import type { Db } from 'mongodb';
import {
  acquireIdempotencyLock,
  buildInvoiceIdempotencyKey,
  completeIdempotencyLock,
  releaseIdempotencyLock,
} from './idempotency';

function createMockDb() {
  const store = new Map<string, any>();

  const collection = {
    createIndex: async () => 'expiresAt_1',
    insertOne: async (doc: any) => {
      if (store.has(doc._id)) {
        const err: any = new Error('Duplicate key');
        err.code = 11000;
        throw err;
      }
      store.set(doc._id, { ...doc });
      return { insertedId: doc._id };
    },
    findOne: async (query: { _id: string }) => store.get(query._id) ?? null,
    findOneAndUpdate: async (query: any, update: any) => {
      const existing = store.get(query._id);
      if (!existing) return null;
      if (query.expiresAt?.$lte && !(existing.expiresAt <= query.expiresAt.$lte)) {
        return null;
      }
      const next = { ...existing, ...(update.$set || {}) };
      if (update.$unset?.responsePayload !== undefined) {
        delete next.responsePayload;
      }
      store.set(query._id, next);
      return next;
    },
    updateOne: async (query: { _id: string }, update: any) => {
      const existing = store.get(query._id);
      if (existing) {
        store.set(query._id, { ...existing, ...(update.$set || {}) });
      }
      return { modifiedCount: existing ? 1 : 0 };
    },
    deleteOne: async (query: { _id: string; status?: string }) => {
      const existing = store.get(query._id);
      if (existing && (!query.status || existing.status === query.status)) {
        store.delete(query._id);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
  };

  return {
    db: { collection: () => collection } as unknown as Db,
    store,
  };
}

describe('idempotency helpers', () => {
  it('prefers explicit header key over body key and payload fingerprint', () => {
    const key = buildInvoiceIdempotencyKey('hdr-123', 'body-456', {
      customerName: 'Ali',
    });
    expect(key).toBe('inv:key:hdr-123');
  });

  it('produces identical deterministic SHA-256 keys for identical double-click payloads', () => {
    const a = buildInvoiceIdempotencyKey(null, undefined, {
      customerName: '  Ali Khan ',
      customerContactNumber: '03001234567',
      receivedAmount: '15000',
      productDetail: [{ brandName: 'Exide', series: 'N70', quantity: 1 }],
    });
    const b = buildInvoiceIdempotencyKey(undefined, '', {
      customerName: 'ali khan',
      customerContactNumber: '03001234567',
      receivedAmount: 15000,
      productDetail: [{ brandName: 'Exide', series: 'N70', quantity: 1 }],
    });
    const c = buildInvoiceIdempotencyKey(undefined, '', {
      customerName: 'ali khan',
      customerContactNumber: '03001234567',
      receivedAmount: 15000,
      productDetail: [{ brandName: 'Exide', series: 'N70', quantity: 2 }],
    });

    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('blocks concurrent duplicate lock, replays completed response, and allows retry after release', async () => {
    const { db } = createMockDb();
    const key = 'inv:key:test-1';

    expect(await acquireIdempotencyLock(db, key, 60)).toEqual({
      acquired: true,
    });

    // Second concurrent attempt is blocked as in-progress
    expect(await acquireIdempotencyLock(db, key, 60)).toEqual({
      acquired: false,
      completed: false,
    });

    // After completion, duplicate submission replays cached payload
    await completeIdempotencyLock(db, key, {
      message: 'Invoice created successfully',
      customerId: 'cust-1',
    });
    expect(await acquireIdempotencyLock(db, key, 60)).toEqual({
      acquired: false,
      completed: true,
      responsePayload: {
        message: 'Invoice created successfully',
        customerId: 'cust-1',
      },
    });

    // Release on failure allows retry
    const retryKey = 'inv:key:test-retry';
    expect(await acquireIdempotencyLock(db, retryKey, 60)).toEqual({
      acquired: true,
    });
    await releaseIdempotencyLock(db, retryKey);
    expect(await acquireIdempotencyLock(db, retryKey, 60)).toEqual({
      acquired: true,
    });
  });
});
