import asyncio
import logging
import os
from contextlib import asynccontextmanager
from io import BytesIO
from secrets import compare_digest
from time import perf_counter

from fastapi import FastAPI, HTTPException, Request
from PIL import Image, ImageOps, UnidentifiedImageError
from rapidocr import RapidOCR
from starlette.concurrency import run_in_threadpool

MAX_BYTES = 4 * 1024 * 1024
MAX_PIXELS = 20_000_000
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    token = os.environ.get("OCR_SERVICE_TOKEN", "")
    if len(token) < 32:
        raise RuntimeError("Set OCR_SERVICE_TOKEN to a random secret of at least 32 characters")
    app.state.token = token
    # Load once at startup, not for every photograph.
    app.state.engine = RapidOCR()
    app.state.lock = asyncio.Lock()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
async def health():
    return {"status": "ok"}


def recognize(engine, data: bytes):
    started = perf_counter()
    try:
        with Image.open(BytesIO(data)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(415, "Use a JPEG, PNG or WebP image")
            if source.width * source.height > MAX_PIXELS:
                raise HTTPException(413, "Image exceeds 20 megapixels; crop it to the code")
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(400, "Image is damaged or cannot be decoded")

    # Keep text legible while bounding inference cost on phone photos.
    image.thumbnail((2000, 2000))
    result = engine(image)
    lines = [
        {"text": text.strip(), "confidence": float(score)}
        for text, score in zip(result.txts or (), result.scores or ())
        if text.strip()
    ]
    return {"lines": lines, "elapsedMs": round((perf_counter() - started) * 1000)}


@app.post("/scan")
async def scan(request: Request):
    expected = f"Bearer {request.app.state.token}".encode()
    if not compare_digest(request.headers.get("authorization", "").encode(), expected):
        raise HTTPException(401, "Unauthorized")
    if request.headers.get("content-type", "").split(";")[0] not in IMAGE_TYPES:
        raise HTTPException(415, "Use a JPEG, PNG or WebP image")
    if request.app.state.lock.locked():
        raise HTTPException(429, "Scanner is busy; please try again")

    async with request.app.state.lock:
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > MAX_BYTES:
                raise HTTPException(413, "Image exceeds 4 MB; crop or resize it")
            data.extend(chunk)
        if not data:
            raise HTTPException(400, "An image is required")
        try:
            return await run_in_threadpool(recognize, request.app.state.engine, bytes(data))
        except HTTPException:
            raise
        except Exception:
            logging.exception("RapidOCR inference failed")
            raise HTTPException(500, "Could not scan this image; try a clearer photo")
