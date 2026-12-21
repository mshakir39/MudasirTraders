# Warranty OCR service

The browser sends a JPEG/PNG/WebP to the admin-only Next.js endpoint
`POST /api/warranty/scan`. Next.js forwards it to this service. RapidOCR uses
ONNX Runtime on CPU and keeps its models loaded between requests. Photos are
processed in memory, not saved. Detected text is only a suggestion; the admin
selects/corrects a warranty code and uses the existing database lookup.

## Local setup (Python 3.12)

From the project root:

```sh
python3 -m venv services/ocr/.venv
services/ocr/.venv/bin/pip install -r services/ocr/requirements.txt
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

Use that generated secret for BOTH processes. In your local Next.js environment
(`.env.local`, never a `NEXT_PUBLIC_` variable):

```dotenv
OCR_SERVICE_URL=http://127.0.0.1:8001
OCR_SERVICE_TOKEN=<generated-secret>
```

Start the service in a second terminal (loads the same `.env.local`):

```sh
pnpm ocr:dev
```

Wait for startup to complete, then restart `pnpm dev`. RapidOCR uses its bundled
models and downloads missing models at startup (internet access required for
downloads); retain that model cache on the service host. Startup fails visibly
if the models cannot load.

## Deployment

Run the Python service on a persistent Python-capable host/container. A Next.js
or Vercel deployment alone does **not** start it. Set `OCR_SERVICE_URL` to its
reachable base URL and the same `OCR_SERVICE_TOKEN` on both deployments. Use
HTTPS between hosts; keep the service private where possible. For a container,
bind Uvicorn to `0.0.0.0`, and install dependencies/models during deployment.

The browser only calls your Next.js server; it has no OCR secret and makes no
OCR CDN requests. Camera use requires HTTPS (or localhost) and user permission.

Requests are limited to 4 MiB and decoded images to 20 megapixels. Only one scan
runs at a time per worker; another returns a retryable busy response. The proxy
times out after 30 seconds. For clear codes, fill the frame with the label and
avoid blur/glare. The UI reports processing time, not total round-trip latency;
accuracy and speed need measuring on actual warranty cards.

## Tests

```sh
services/ocr/.venv/bin/pip install httpx2
services/ocr/.venv/bin/python -m unittest discover -s services/ocr -p 'test_*.py'
pnpm test -- --runInBand src/features/warranty-management/lib/scannedCodes.test.ts src/app/api/warranty/scan/route.test.ts
```
