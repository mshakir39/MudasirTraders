// lib/connectToMongoDB.ts
import { ClientSession, Db, MongoClient } from 'mongodb';

// ============================================================
// Config
// ============================================================

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

function extractDbNameFromUri(uri: string): string | null {
  try {
    const match = uri.match(/\/([^/?]+)(?:\?|$)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

const MONGODB_DB =
  process.env.MONGODB_DB || extractDbNameFromUri(MONGODB_URI) || 'batteryStore';

// ============================================================
// Global singleton — survives Next.js hot reloads in dev
// ============================================================

declare global {
  var _mongoClient: MongoClient | undefined;
  var _mongoDb: Db | undefined;
  var _mongoConnecting: Promise<Db | null> | undefined;
}

// ============================================================
// Main connect function
// ============================================================

export async function connectToMongoDB(): Promise<Db | null> {
  // 1. Already connected — return immediately
  if (global._mongoDb) {
    return global._mongoDb;
  }

  // 2. Connection in progress — wait for it instead of opening a second one
  if (global._mongoConnecting) {
    return global._mongoConnecting;
  }

  // 3. Skip during Next.js build
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    console.log('🚫 Skipping MongoDB connection during build phase');
    return null;
  }

  // 4. Create new connection
  global._mongoConnecting = (async () => {
    try {
      console.log('🔗 Connecting to MongoDB...');

      const client = new MongoClient(MONGODB_URI, {
        maxPoolSize: 10,
        minPoolSize: 2, // keep at least 2 connections warm
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
      });

      await client.connect();
      const db = client.db(MONGODB_DB);

      // Ping to verify connection is actually alive
      await db.command({ ping: 1 });

      global._mongoClient = client;
      global._mongoDb = db;
      global._mongoConnecting = undefined;

      console.log(`✅ MongoDB connected — db: ${MONGODB_DB}`);
      return db;
    } catch (error) {
      console.error('❌ MongoDB connection error:', error);
      global._mongoConnecting = undefined;
      return null;
    }
  })();

  return global._mongoConnecting;
}

export async function getMongoClient(): Promise<MongoClient | null> {
  await connectToMongoDB();
  return global._mongoClient ?? null;
}

function isStandaloneTransactionUnsupported(error: unknown): boolean {
  const err = error as { code?: number; codeName?: string; message?: string };
  if (!err) return false;
  if (err.code === 20 || err.codeName === 'IllegalOperation') return true;
  const msg = String(err.message || '');
  return (
    msg.includes('Transaction numbers are only allowed on a replica set') ||
    msg.includes('replica set member or mongos')
  );
}

/**
 * Executes a callback inside a MongoDB multi-document transaction on replica sets / Atlas.
 * Falls back to a non-transactional execution only if connected to a standalone MongoDB server
 * that does not support transactions.
 */
export async function withMongoTransaction<T>(
  work: (db: Db, session?: ClientSession) => Promise<T>
): Promise<T> {
  const db = await connectToMongoDB();
  const client = global._mongoClient;

  if (!db || !client) {
    throw new Error('Failed to connect to MongoDB');
  }

  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(db, session);
    });
    return result;
  } catch (error) {
    if (isStandaloneTransactionUnsupported(error)) {
      console.warn(
        'MongoDB standalone server detected; running operation without multi-document transaction.'
      );
      return work(db, undefined);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

// ============================================================
// Utilities
// ============================================================

export async function closeMongoConnection(): Promise<void> {
  if (global._mongoClient) {
    try {
      await global._mongoClient.close();
      console.log('🔌 MongoDB connection closed');
    } catch (error) {
      console.error('Error closing MongoDB connection:', error);
    } finally {
      global._mongoClient = undefined;
      global._mongoDb = undefined;
      global._mongoConnecting = undefined;
    }
  }
}

export function getConnectionStats() {
  return {
    isConnected: !!global._mongoDb,
    isConnecting: !!global._mongoConnecting,
  };
}

export function isBuildMode(): boolean {
  return process.env.NEXT_PHASE === 'phase-production-build';
}

export { MONGODB_DB };
