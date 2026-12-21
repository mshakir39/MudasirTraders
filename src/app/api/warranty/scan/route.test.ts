/** @jest-environment node */
import { NextRequest, NextResponse } from 'next/server';
import { requireApiAdmin } from '@/lib/auth';
import { POST } from './route';

jest.mock('@/lib/auth', () => ({ requireApiAdmin: jest.fn() }));
const authenticate = jest.mocked(requireApiAdmin);
const originalFetch = global.fetch;
const originalEnv = { ...process.env };

function request(body: BodyInit = 'image-bytes', type = 'image/png') {
  return new NextRequest('http://localhost/api/warranty/scan', {
    method: 'POST',
    headers: { 'Content-Type': type },
    body,
  });
}

beforeEach(() => {
  authenticate.mockResolvedValue({
    authorized: true,
    email: 'admin@mudasirtraders.com',
  });
  process.env.OCR_SERVICE_URL = 'http://127.0.0.1:8001';
  process.env.OCR_SERVICE_TOKEN = 'server-only-test-token';
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  process.env = { ...originalEnv };
  jest.clearAllMocks();
});

it('requires an admin before forwarding an image', async () => {
  authenticate.mockResolvedValue({
    authorized: false,
    response: NextResponse.json({}, { status: 401 }),
  });
  expect((await POST(request())).status).toBe(401);
  expect(global.fetch).not.toHaveBeenCalled();
});

it('bounds uploaded bytes even without content-length and rejects unsupported images', async () => {
  expect(
    (await POST(request(new Uint8Array(4 * 1024 * 1024 + 1)))).status
  ).toBe(413);
  expect((await POST(request('svg', 'image/svg+xml'))).status).toBe(415);
  expect((await POST(request(''))).status).toBe(400);
  expect(global.fetch).not.toHaveBeenCalled();
});

it('forwards to the private service with the server token and returns OCR lines', async () => {
  const output = {
    lines: [{ text: 'OSK-123456', confidence: 0.98 }],
    elapsedMs: 120,
  };
  jest.mocked(fetch).mockResolvedValue(Response.json(output));
  const response = await POST(request());
  expect(await response.json()).toEqual({ success: true, ...output });
  expect(fetch).toHaveBeenCalledWith(
    'http://127.0.0.1:8001/scan',
    expect.objectContaining({
      headers: {
        'Content-Type': 'image/png',
        Authorization: 'Bearer server-only-test-token',
      },
    })
  );
});

it('reports missing configuration and upstream failure clearly', async () => {
  delete process.env.OCR_SERVICE_URL;
  expect((await POST(request())).status).toBe(503);
  process.env.OCR_SERVICE_URL = 'http://127.0.0.1:8001';
  jest.mocked(fetch).mockRejectedValueOnce(new Error('connection refused'));
  expect((await POST(request())).status).toBe(502);
  jest
    .mocked(fetch)
    .mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'));
  expect((await POST(request())).status).toBe(504);
  jest.mocked(fetch).mockResolvedValueOnce(Response.json({}, { status: 429 }));
  expect((await POST(request())).status).toBe(429);
  jest.mocked(fetch).mockResolvedValueOnce(Response.json({ lines: 'invalid' }));
  expect((await POST(request())).status).toBe(502);
});
