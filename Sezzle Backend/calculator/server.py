"""Small HTTP adapter for the calculator service."""

import json
import logging
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from calculator.service import CalculatorError, calculate


MAX_BODY_BYTES = 16 * 1024


def reject_nonstandard_number(value: str) -> None:
    """JSON permits numbers, but Python's decoder also accepts NaN/Infinity by default."""
    raise ValueError(f"Non-standard JSON number: {value}")


class CalculatorHandler(BaseHTTPRequestHandler):
    allowed_origins = frozenset()

    def _send(self, status: int, body: Any) -> None:
        data = json.dumps(body, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        origin = self.headers.get("Origin")
        if origin and origin in self.allowed_origins:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(data)

    def _error(self, status: int, code: str, message: str) -> None:
        self._send(status, {"error": {"code": code, "message": message}})

    def do_OPTIONS(self) -> None:
        if self.path != "/api/calculate":
            self._error(404, "NOT_FOUND", "Endpoint not found.")
            return
        origin = self.headers.get("Origin")
        if not origin or origin not in self.allowed_origins:
            self._error(403, "FORBIDDEN_ORIGIN", "This origin is not allowed.")
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", origin)
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send(200, {"status": "ok"})
        elif self.path == "/api/calculate":
            self._error(405, "METHOD_NOT_ALLOWED", "Use POST for calculations.")
        else:
            self._error(404, "NOT_FOUND", "Endpoint not found.")

    def do_POST(self) -> None:
        if self.path != "/api/calculate":
            self._error(404, "NOT_FOUND", "Endpoint not found.")
            return
        if self.headers.get_content_type() != "application/json":
            self._error(415, "INVALID_REQUEST", "Send a JSON request with Content-Type: application/json.")
            return

        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self._error(400, "INVALID_REQUEST", "A valid Content-Length is required.")
            return
        if length < 0:
            self._error(400, "INVALID_REQUEST", "A valid Content-Length is required.")
            return
        if length > MAX_BODY_BYTES:
            self._error(413, "INVALID_REQUEST", "Request body is too large.")
            return

        try:
            payload = json.loads(
                self.rfile.read(length).decode("utf-8"),
                parse_constant=reject_nonstandard_number,
            )
        except (UnicodeDecodeError, ValueError, RecursionError):
            self._error(400, "INVALID_REQUEST", "Provide a valid JSON request body.")
            return

        try:
            result = calculate(payload)
        except CalculatorError as exc:
            self._error(422, exc.code, exc.message)
            return
        except Exception:
            logging.exception("Unexpected calculation failure")
            self._error(500, "INTERNAL_ERROR", "The calculation could not be completed.")
            return
        self._send(200, {"result": result})


def create_server(host: str = "127.0.0.1", port: int = 3001, allowed_origins=()) -> ThreadingHTTPServer:
    handler = type("ConfiguredCalculatorHandler", (CalculatorHandler,), {
        "allowed_origins": frozenset(allowed_origins),
    })
    return ThreadingHTTPServer((host, port), handler)


def main() -> None:
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "3001"))
    origins = [origin.strip() for origin in os.environ.get("CORS_ALLOW_ORIGINS", "").split(",") if origin.strip()]
    server = create_server(host, port, origins)
    print(f"Calculator API listening on http://{host}:{server.server_port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
