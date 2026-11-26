import http.client
import json
import threading
import unittest
from unittest.mock import patch

from calculator.server import create_server


class CalculatorServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server("127.0.0.1", 0, ["http://localhost:5173"])
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            conn.request(method, path, body=body, headers=headers or {})
            response = conn.getresponse()
            return response.status, dict(response.getheaders()), (
                json.loads(response.read()) if response.status != 204 else None
            )
        finally:
            conn.close()

    def post(self, payload, headers=None):
        return self.request(
            "POST", "/api/calculate", json.dumps(payload),
            {"Content-Type": "application/json", **(headers or {})},
        )

    def test_calculation_and_health(self):
        status, _, body = self.post({"operation": "add", "operands": [0.1, 0.2]})
        self.assertEqual((status, body), (200, {"result": 0.3}))
        self.assertEqual(self.request("GET", "/health")[2], {"status": "ok"})

    def test_expression_precedence_and_precision(self):
        cases = [
            ({"operations": ["multiply", "add", "divide"], "operands": [50, 4, 8, 2]}, 204),
            ({"operations": ["divide", "multiply"], "operands": [1, 3, 3]}, 1),
            ({"operations": ["divide", "divide"], "operands": [16, 4, 2]}, 2),
            ({"operations": ["power", "power"], "operands": [2, 3, 2]}, 512),
            ({"operation": "divide", "operands": [2, 3]}, 0.666667),
        ]
        for payload, expected in cases:
            with self.subTest(payload=payload):
                status, _, body = self.post(payload)
                self.assertEqual((status, body), (200, {"result": expected}))

    def test_errors_use_frontend_envelope(self):
        status, _, body = self.post({"operation": "divide", "operands": [1, 0]})
        self.assertEqual(status, 422)
        self.assertEqual(body, {"error": {"code": "DIVISION_BY_ZERO", "message": "Cannot divide by zero."}})
        status, _, body = self.post({"operation": "add", "operands": [1, "2"]})
        self.assertEqual((status, body["error"]["code"]), (422, "INVALID_OPERAND"))
        status, _, body = self.post({"operation": "add", "operands": [1, 2, 3]})
        self.assertEqual((status, body["error"]["code"]), (422, "INVALID_REQUEST"))

    def test_malformed_and_unsupported_requests(self):
        cases = [
            ("POST", "/api/calculate", b"{", {"Content-Type": "application/json"}, 400),
            ("POST", "/api/calculate", b'{"operation":NaN}', {"Content-Type": "application/json"}, 400),
            ("POST", "/api/calculate", b"[" * 1100 + b"]" * 1100, {"Content-Type": "application/json"}, 400),
            ("POST", "/api/calculate", b"{}", {"Content-Type": "text/plain"}, 415),
            ("POST", "/api/calculate", b"x" * 16385, {"Content-Type": "application/json"}, 413),
            ("GET", "/api/calculate", None, {}, 405),
            ("GET", "/missing", None, {}, 404),
        ]
        for method, path, body, headers, expected in cases:
            with self.subTest(method=method, path=path, expected=expected):
                status, _, response = self.request(method, path, body, headers)
                self.assertEqual(status, expected)
                self.assertIn("error", response)

    def test_unexpected_failure_returns_safe_json(self):
        with patch("calculator.server.calculate", side_effect=RuntimeError("secret details")):
            with patch("calculator.server.logging.exception"):
                status, _, body = self.post({"operation": "add", "operands": [1, 2]})
        self.assertEqual(status, 500)
        self.assertEqual(body["error"]["code"], "INTERNAL_ERROR")
        self.assertNotIn("secret details", str(body))

    def test_cors_only_for_configured_origins(self):
        status, headers, _ = self.request(
            "OPTIONS", "/api/calculate", headers={"Origin": "http://localhost:5173"}
        )
        self.assertEqual(status, 204)
        self.assertEqual(headers["Access-Control-Allow-Origin"], "http://localhost:5173")
        self.assertEqual(headers["Access-Control-Allow-Methods"], "POST, OPTIONS")
        status, headers, _ = self.post(
            {"operation": "sqrt", "operands": [9]}, {"Origin": "https://untrusted.example"}
        )
        self.assertEqual(status, 200)
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        self.assertEqual(
            self.request("OPTIONS", "/api/calculate", headers={"Origin": "https://untrusted.example"})[0],
            403,
        )
