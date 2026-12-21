import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiAdmin } from '@/lib/auth';

export const runtime = 'nodejs';
export const maxDuration = 35;

const MAX_BYTES = 4 * 1024 * 1024;
const scanResult = z.object({
  lines: z
    .array(
      z.object({
        text: z.string().max(4096),
        confidence: z.number().min(0).max(1),
      })
    )
    .max(1000),
  elapsedMs: z.number().nonnegative(),
});

function failure(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  const url = process.env.OCR_SERVICE_URL;
  const token = process.env.OCR_SERVICE_TOKEN;
  if (!url || !token) return failure('The OCR service is not configured.', 503);

  const type = request.headers.get('content-type')?.split(';')[0] || '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    return failure('Use a JPEG, PNG or WebP image.', 415);
  }
  if (Number(request.headers.get('content-length')) > MAX_BYTES) {
    return failure('Image exceeds 4 MB; crop or resize it.', 413);
  }

  try {
    const reader = request.body?.getReader();
    if (!reader) return failure('An image is required.', 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return failure('Image exceeds 4 MB; crop or resize it.', 413);
      }
      chunks.push(value);
    }
    if (!size) return failure('An image is required.', 400);

    const response = await fetch(`${url.replace(/\/$/, '')}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': type, Authorization: `Bearer ${token}` },
      body: Buffer.concat(chunks),
      signal: AbortSignal.timeout(30_000),
      cache: 'no-store',
      redirect: 'error',
    });
    if (!response.ok) {
      const messages: Record<number, string> = {
        400: 'Image could not be decoded. Try another photo.',
        413: 'Image is too large; crop it to the warranty code.',
        415: 'Use a JPEG, PNG or WebP image.',
        429: 'Scanner is busy. Please try again shortly.',
      };
      return failure(
        messages[response.status] ||
          'OCR service is unavailable. Please try again.',
        messages[response.status] ? response.status : 502
      );
    }
    const result = scanResult.safeParse(await response.json());
    if (!result.success)
      return failure('OCR service returned an invalid result.', 502);
    return NextResponse.json({ success: true, ...result.data });
  } catch (error) {
    const timeout =
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      error.name === 'TimeoutError';
    return failure(
      timeout
        ? 'Scan timed out. Try a closer photo of the code.'
        : 'Cannot reach the OCR service. Please check that it is running.',
      timeout ? 504 : 502
    );
  }
}
