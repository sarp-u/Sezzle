# Sezzle Calculator Backend

Dependency-free Python 3.9+ REST API for the neighboring `Sezzle Frontend` application. Only this backend is implemented here.

## Run locally

```sh
python3 -m calculator.server
```

The API listens at `http://127.0.0.1:3001` by default, matching the frontend Vite proxy. In `../Sezzle Frontend`, run `npm install` and `npm run dev`, then visit `http://localhost:5173`. No frontend changes are required.

Configure the listener with `HOST` and `PORT` (for example, `HOST=0.0.0.0 PORT=3001 python3 -m calculator.server`). The Vite/nginx proxy needs no CORS setup. For direct cross-origin requests, set `CORS_ALLOW_ORIGINS` to a comma-separated list of exact frontend origins, e.g. `CORS_ALLOW_ORIGINS=http://localhost:5173,https://app.example.com`.

## Run frontend and backend with Docker

From the parent project directory:

```sh
docker compose up --build
```

Open <http://localhost:8080>. Stop both containers with `docker compose down`.

## API

`POST /api/calculate` with `Content-Type: application/json`:

```sh
curl -X POST http://localhost:3001/api/calculate \
  -H 'Content-Type: application/json' \
  -d '{"operation":"power","operands":[2,3]}'
```

Success: `200 {"result":8.0}`. Supported binary operations: `add`, `subtract`, `multiply`, `divide`, `power`. Unary operations: `sqrt`, `percent` (divides by 100). Binary operations require exactly two operands; unary operations require exactly one. Only finite JSON numbers are accepted (not booleans or numeric strings).

For chained expressions, send `{"operations":["multiply","add","divide"],"operands":[50,4,8,2]}` to the same endpoint. This returns `{"result":204.0}`. Powers run first and associate right to left. Multiplication and division run next, followed by addition and subtraction. Operators at those two levels associate left to right.

Errors use `{"error":{"code":"DIVISION_BY_ZERO","message":"Cannot divide by zero."}}`. Malformed JSON returns 400; unsupported media type 415; oversized bodies 413; invalid operation/arity/operand or mathematical domain errors 422. Codes include `INVALID_REQUEST`, `INVALID_OPERAND`, `DIVISION_BY_ZERO`, `NEGATIVE_SQUARE_ROOT`, and `NON_FINITE_RESULT`. `GET /health` returns `{"status":"ok"}`.

## Tests

```sh
python3 -m unittest discover -s tests -v
```

## Design

`calculator/service.py` handles arithmetic, validation, and domain errors. `calculator/server.py` handles HTTP, JSON, body size, and configurable CORS. The API rounds the final result to at most six decimal places and keeps intermediate results unrounded.
