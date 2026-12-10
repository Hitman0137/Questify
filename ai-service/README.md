# Questify AI Service (`ai-service`)

Internal-only Python FastAPI service for AI/ML workloads. It binds to `127.0.0.1` only, has no CORS, and is called exclusively by the Node/Express backend (never directly by the browser).

## Setup (Windows PowerShell)

```powershell
cd ai-service
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
# Set AI_INTERNAL_TOKEN in ai-service/.env to a random >= 32-character secret
```

## Run the Service

```powershell
cd ai-service
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Run Tests

```powershell
ai-service\.venv\Scripts\python.exe -m pytest -q ai-service/tests
```

## Run Day 15 Smoke Test

With the service running in another terminal:

```powershell
powershell -ExecutionPolicy Bypass -File ai-service/scripts/smoke-day15.ps1
```

## Environment Variables

| Variable | Default | Notes |
| --- | --- | --- |
| `AI_INTERNAL_TOKEN` | *(required, >= 32 chars)* | Shared internal secret sent via `X-Internal-Token` |
| `AI_ENV` | `production` | Set to `development` to enable `/docs`, `/redoc`, and `/openapi.json` |
| `AI_PORT` | `8000` | Port used by uvicorn and `smoke-day15.ps1` |
