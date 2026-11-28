# Sezzle Calculator

A calculator application with a React frontend and a Python backend.

## Run with Docker

Requirement: Docker Desktop (or Docker Engine with the Compose plugin).

From the project root, run:

```bash
docker compose up --build
```

The frontend starts after the backend passes its health check. Open the application at <http://localhost:8080>. The backend health check is available at <http://localhost:3001/health>.

To run the containers in the background:

```bash
docker compose up --build -d
```

To view the logs:

```bash
docker compose logs -f
```

To stop the application:

```bash
docker compose down
```

If you encounter a port conflict, first stop any previously started project containers:

```bash
docker compose down
```

## Run without Docker

Backend:

```bash
cd "Sezzle Backend"
python3 -m calculator.server
```

In another terminal, start the frontend:

```bash
cd "Sezzle Frontend"
npm install
npm run dev
```

Then open <http://localhost:5173>.
