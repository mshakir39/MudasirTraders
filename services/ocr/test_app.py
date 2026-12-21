import os
import unittest
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from PIL import Image

from app import app, MAX_BYTES


class ScanTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {"OCR_SERVICE_TOKEN": "test-token-" * 4})
        self.env.start()
        self.engine = Mock(return_value=SimpleNamespace(txts=("OSK-123456",), scores=(0.98,)))
        self.factory = patch("app.RapidOCR", return_value=self.engine)
        self.model_factory = self.factory.start()
        self.client = TestClient(app)
        self.client.__enter__()
        self.addCleanup(self.env.stop)
        self.addCleanup(self.factory.stop)
        self.addCleanup(self.client.__exit__, None, None, None)
        self.headers = {"Authorization": f"Bearer {'test-token-' * 4}", "Content-Type": "image/png"}
        image = BytesIO()
        Image.new("RGB", (100, 50), "white").save(image, "PNG")
        self.image = image.getvalue()

    def test_reuses_model_and_returns_text(self):
        for _ in range(2):
            response = self.client.post("/scan", headers=self.headers, content=self.image)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["lines"], [{"text": "OSK-123456", "confidence": 0.98}])
        self.model_factory.assert_called_once()
        self.assertEqual(self.engine.call_count, 2)

    def test_rejects_unauthorized_and_bad_inputs_before_inference(self):
        self.assertEqual(self.client.post("/scan", content=self.image).status_code, 401)
        for content, status in [(b"", 400), (b"not an image", 400), (b"x" * (MAX_BYTES + 1), 413)]:
            with self.subTest(status=status):
                self.assertEqual(self.client.post("/scan", headers=self.headers, content=content).status_code, status)
        self.assertEqual(self.client.post("/scan", headers={**self.headers, "Content-Type": "text/plain"}, content=b"text").status_code, 415)
        self.engine.assert_not_called()

    def test_limits_decoded_pixels(self):
        with patch("app.MAX_PIXELS", 100):
            response = self.client.post("/scan", headers=self.headers, content=self.image)
        self.assertEqual(response.status_code, 413)
        self.engine.assert_not_called()

    def test_empty_ocr_is_a_valid_result(self):
        self.engine.return_value = SimpleNamespace(txts=None, scores=None)
        response = self.client.post("/scan", headers=self.headers, content=self.image)
        self.assertEqual(response.json()["lines"], [])

    def test_busy_service_does_not_start_another_inference(self):
        app.state.lock = Mock(locked=Mock(return_value=True))
        response = self.client.post("/scan", headers=self.headers, content=self.image)
        self.assertEqual(response.status_code, 429)
        self.engine.assert_not_called()


if __name__ == "__main__":
    unittest.main()
