# Sezzle Calculator — React Frontend

A responsive, keyboard-friendly calculator built with **React 19**, **TypeScript**, and **Vite**. Every arithmetic operation is delegated to a backend calculation API through a small, typed client.

This repository contains the **frontend only**. The API contract it expects is documented below.

![Calculator UI](docs/screenshot.jpg)

## Features

- Addition, subtraction, multiplication, division, exponentiation, square root, and percentage
- Chained expressions with a live expression preview
- Input validation before requests, plus friendly handling of API and network errors
- Loading state that prevents duplicate requests
- Full keyboard support (`0–9`, `+ − × ÷ ^ %`, `Enter`, `Esc`, `Backspace`, `S` for square root)
- Responsive layout for desktop, tablet, and mobile
- Accessible controls with labels, focus states, live result announcements, and reduced-motion support
- Unit and integration tests with Vitest, Testing Library, and coverage thresholds

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 + TypeScript |
| Build tool | Vite 8 |
| Styling | Hand-written CSS with custom properties |
| HTTP | Native `fetch` behind a typed client |
| Tests | Vitest + React Testing Library + user-event + jest-dom |

## Getting started

Requirements: **Node.js 20.19+** (or 22.12+), npm, and **Python 3.9+** for the sibling backend.

Start the existing Python backend in one terminal:

```bash
cd "../Sezzle Backend"
python3 -m calculator.server
```

Start the frontend in another terminal:

```bash
cd "../Sezzle Frontend"
npm install
cp .env.example .env
npm run dev
```

Open <http://localhost:5173>. The frontend posts to `/api/calculate`; Vite forwards it to the Python backend at `http://127.0.0.1:3001`. No local arithmetic is performed by the frontend. If your backend listens elsewhere, set `VITE_API_PROXY_TARGET` in `.env` and restart Vite.

> The UI loads without the backend, but calculations require it. Verify it with `curl http://127.0.0.1:3001/health` (expected: `{"status":"ok"}`). When the backend is unavailable, Vite may return a proxy error; the UI displays an error rather than calculating locally.

### Environment variables

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Browser bundle | Base URL for API requests. Use an absolute URL if the API is on another origin. |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:3001` | Vite dev server | Where `/api` is proxied during development. |

`VITE_API_BASE_URL` is embedded at build time; `VITE_API_PROXY_TARGET` is read when the development server starts. Restart Vite after changing either value.

## API contract

The frontend calls one endpoint:

```http
POST {VITE_API_BASE_URL}/calculate
Content-Type: application/json
```

### Request

```json
{
  "operation": "add",
  "operands": [12, 3]
}
```

| Operation | Arity | Result |
| --- | --- | --- |
| `add` | 2 | `a + b` |
| `subtract` | 2 | `a - b` |
| `multiply` | 2 | `a * b` |
| `divide` | 2 | `a / b` |
| `power` | 2 | `a ** b` |
| `sqrt` | 1 | `√a` |
| `percent` | 1 | `a / 100` |

### Success

```http
200 OK
```

```json
{ "result": 15 }
```

### Error

Non-2xx responses must use this envelope:

```json
{
  "error": {
    "code": "DIVISION_BY_ZERO",
    "message": "Cannot divide by zero."
  }
}
```

The frontend displays `error.message` directly, so messages should be user-friendly. Recommended error codes:

| Code | When |
| --- | --- |
| `INVALID_REQUEST` | Malformed body, unknown operation, or wrong number of operands |
| `INVALID_OPERAND` | Missing, non-numeric, or non-finite operand |
| `DIVISION_BY_ZERO` | Divisor is zero |
| `NEGATIVE_SQUARE_ROOT` | `sqrt` operand is negative |
| `NON_FINITE_RESULT` | Operation overflowed or otherwise produced a non-finite value |

### Backend expectations

- Accept finite numbers and the required number of operands for each operation or chain.
- Return only finite results.
- Round final results to at most six decimal places.
- Respond with 4xx for invalid input and 5xx for unexpected failures.
- Enable CORS if the frontend uses an absolute `VITE_API_BASE_URL` on another origin.

### Chained expressions

The UI sends the whole chain in one request. For example, `2 + 3 × 4 =` sends:

```json
{ "operations": ["add", "multiply"], "operands": [2, 3, 4] }
```

The API applies operator precedence and the display shows `14`.

### Example request

```bash
curl -s http://localhost:3001/api/calculate \
  -H 'Content-Type: application/json' \
  -d '{"operation":"divide","operands":[10,4]}'
# {"result":2.5}
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm test` | Run all tests once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with a V8 coverage report and thresholds |

## Architecture

```text
src/
├── api/
│   └── calculatorApi.ts      Typed fetch client, error normalization
├── calculator/
│   ├── engine.ts             Pure state machine, validation, calculation plans
│   ├── keyboard.ts           Keyboard-to-action mapping
│   └── format.ts             Display formatting
├── hooks/
│   └── useCalculator.ts      Owns state, executes plans, handles async lifecycle
├── components/
│   ├── Calculator.tsx        Composition, keyboard listener
│   ├── Display.tsx           Expression, value, loading and error states
│   ├── Keypad.tsx            Key definitions and button grid
├── App.tsx
├── main.tsx
└── styles.css
```

### Data flow

```text
User action
   │
   ▼
dispatch(action)
   │
   ▼
pure reduce(state, action) ──► { nextState, plan? }
   │                              │
   ▼                              ▼
React state               useCalculator executes plan
                                  │
                                  ▼
                       POST /api/calculate (1..n calls)
                                  │
                                  ▼
                    completePlan / failPlan → React state
```

### Design rationale

- **Pure calculation engine.** `engine.ts` contains no React or network code. It is a deterministic reducer that can be tested exhaustively, including edge cases such as incomplete expressions, operator replacement, and error recovery.
- **Plans separate decisions from I/O.** Actions that need the API return a `CalculationPlan` instead of performing a request. The hook executes the plan, then folds the result back with `completePlan` or `failPlan`. This keeps async behavior in one place and makes the UI layer simple.
- **Typed API boundary.** `calculatorApi.ts` owns URL construction, headers, response validation, and error normalization (`CalculatorApiError` with `code` and `status`). Components never see raw `fetch` failures.
- **One in-flight calculation.** While a plan is running, the keypad is disabled and the keyboard dispatcher ignores input, preventing duplicate or out-of-order requests. Requests are aborted on unmount.
- **Predictable error recovery.** After an API error, typing a digit continues the existing expression so the user can correct the operand and retry. Clear resets the expression.
- **Presentational components.** `Display` and `Keypad` receive data and callbacks. Layout and styling live in CSS with custom properties rather than in component logic.
- **Keyboard parity.** Every key has a keyboard equivalent, mapped by a small pure function that is tested independently.
- **Accessibility.** Buttons have explicit labels, the display is a live region (`status`, or `alert` for errors), focus rings are visible, and motion is reduced when requested.

### Behavior notes

- Percentage is unary: `50 %` → `0.5`.
- Exponentiation is binary: `2 xʸ 8` → `256`.
- After `=`, typing a digit starts a new expression; pressing an operator continues from the result.
- Input is limited to 18 characters per operand; very large/small results use exponential notation.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `0`–`9`, `.` | Enter a number |
| `+`, `-`, `*` / `x`, `/`, `^` | Add, subtract, multiply, divide, exponentiate |
| `%` | Percentage |
| `S` | Square root |
| `Enter` or `=` | Calculate |
| `Backspace` | Delete the last digit |
| `Esc`, `Delete`, or `C` | Clear |

When a button has keyboard focus, `Enter` and `Space` activate that button instead of being captured globally.

## Testing

```bash
npm test
npm run test:coverage
```

The suite covers the calculator across six test files:

- **Engine tests** cover number entry, leading zeros, decimals, sign toggling, backspace, operator replacement, chained plans, completion, error recovery, unary operations, and validation.
- **API client tests** cover request shape, base URL handling, abort signals, API error envelopes, network failures, malformed responses, and non-finite results.
- **Component tests** cover addition, chained evaluation, divide-by-zero recovery, incomplete-expression validation, square root, percentage, keyboard entry, continuing from a result, and the disabled loading state.
- **Keyboard and formatting tests** cover the full shortcut map and display formatting.

Coverage thresholds are enforced in `vite.config.ts`: 85% statements, 80% branches, 90% functions, 85% lines.

## Production build and deployment

```bash
npm run build
npm run preview
```

`dist/` is a static bundle. In production, serve it from any static host and reverse-proxy `/api` to the calculator backend. If the API is on a different origin, build with an absolute base URL:

```bash
VITE_API_BASE_URL=https://api.example.com/api npm run build
```

Make sure that origin allows the frontend origin via CORS.

### Docker

The included multi-stage `Dockerfile` builds the app and serves it with nginx. The nginx template proxies `/api` to `BACKEND_URL` at container startup, so the API address can change without rebuilding the image.

```bash
docker build -t sezzle-calculator-web .
docker run --rm -p 8080:80 \
  -e BACKEND_URL=http://host.docker.internal:3001 \
  --add-host=host.docker.internal:host-gateway \
  sezzle-calculator-web
```

Frontend ve backend'i birlikte çalıştırmak için proje kökündeki Compose dosyasını kullanın:

```bash
cd ..
docker compose up --build
```

Then open <http://localhost:8080>. Compose starts the Python backend, waits for its health check, and connects nginx to it over the internal Docker network.

The container exposes `/healthz` for health checks.

## Scope and possible next steps

- Parentheses are not supported.
- End-to-end browser tests (for example Playwright) could complement the current integration tests.
