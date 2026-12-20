import { NextRequest, NextResponse } from 'next/server';
import { connectToMongoDB } from '@/app/libs/connectToMongoDB';
import { requireApiAdmin } from '@/lib/auth';

export async function GET(request: NextRequest) {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_DEBUG_ENDPOINTS !== 'true'
  ) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  try {
    const db = await connectToMongoDB();
    if (!db) {
      return NextResponse.json(
        { error: 'Failed to connect to database' },
        { status: 500 }
      );
    }

    const historyCollection = db.collection('stockHistory');
    const count = await historyCollection.countDocuments();
    const sample = await historyCollection.find().limit(5).toArray();

    const stockCollection = db.collection('stock');
    const stockCount = await stockCollection.countDocuments();
    const stockSample = await stockCollection.find().limit(3).toArray();

    return NextResponse.json({
      stockHistory: { exists: true, count, sample },
      stock: { exists: true, count: stockCount, sample: stockSample },
    });
  } catch (error: any) {
    console.error('Debug error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
