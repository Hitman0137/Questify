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

## Run Day 16 Smoke Test (Live LLM)

With `AI_API_KEY` set in `ai-service/.env` and the service running:

```powershell
powershell -ExecutionPolicy Bypass -File ai-service/scripts/smoke-day16.ps1
```

## Run Day 17 Smoke Test (Live LLM)

With `AI_API_KEY` set in `ai-service/.env` and the service running:

```powershell
powershell -ExecutionPolicy Bypass -File ai-service/scripts/smoke-day17.ps1
```

## Run Day 18 Smoke Test (Adaptive Difficulty)

With the service running in another terminal (no LLM call):

```powershell
powershell -ExecutionPolicy Bypass -File ai-service/scripts/smoke-day18.ps1
```

## Train Adaptive Difficulty Model (Day 18)

Regenerates `app/services/ml/adaptive_model.json` deterministically (`seed=42`, pure JSON weights):

```powershell
ai-service\.venv\Scripts\python.exe ai-service/scripts/train_adaptive_model.py
```

## AI Guide Chat Endpoint (Day 16)

- `POST /internal/ai-guide/chat` (requires `X-Internal-Token`)
- Request: `{ "message": string (1..2000 chars), "history"?: [{ "role": "user" | "assistant", "content": string (1..2000 chars) }] (max 10) }`
- Response (`200`): `{ "success": true, "data": { "reply": string, "model": string, "usage": { "inputTokens": number, "outputTokens": number } } }`
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `504 AI_TIMEOUT`, `502 AI_UNAVAILABLE`, `502 AI_BAD_RESPONSE`

## AI Guide Task Endpoints (Day 17)

All three require `X-Internal-Token`, reject unknown fields (`extra="forbid"`), wrap learner data in neutralized delimiter blocks, and return the same `200` / error shape as `/chat`:
- `POST /internal/ai-guide/hint`: `{ "missionTitle" (1..200), "missionDescription" (1..2000), "learnerCode" (1..5000), "hintLevel" (integer 1..3) }`
- `POST /internal/ai-guide/explain`: `{ "code"?: string (<=3000), "topic"?: string (<=3000) }` (at least one required)
- `POST /internal/ai-guide/analyze-mistake`: `{ "missionTitle" (1..200), "missionDescription" (1..2000), "learnerCode" (1..5000), "errorOutput"?: string (<=2000) }`

## Adaptive Difficulty Endpoint (Day 18)

- `POST /internal/adaptive/next-difficulty` (requires `X-Internal-Token`, `extra="forbid"`)
- Request: `{ "userId": string (1..64), "missionId": string (1..64), "recentAttempts": [{ "questionId": string (1..64), "topicTag": string (1..64), "difficulty": "easy"|"medium"|"hard", "isCorrect": bool, "timeTakenSec": number (0..3600), "createdAt"?: ISO datetime }] (max 50, ordered oldest first, newest last), "currentDifficulty"?: "easy"|"medium"|"hard" }`
- Response (`200`): `{ "success": true, "data": { "recommendedDifficulty": "easy"|"medium"|"hard", "confidence": float (0..1), "topicWeights": { "<topicTag>": float }, "reason": string } }`
- Errors: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `503 MODEL_NOT_READY`

## Environment Variables

| Variable | Default | Notes |
| --- | --- | --- |
| `AI_INTERNAL_TOKEN` | *(required, >= 32 chars)* | Shared internal secret sent via `X-Internal-Token` |
| `AI_ENV` | `production` | Set to `development` to enable `/docs`, `/redoc`, and `/openapi.json` |
| `AI_PORT` | `8000` | Port used by uvicorn and smoke scripts |
| `AI_PROVIDER` | *(required, `gemini`)* | LLM provider identifier |
| `AI_API_KEY` | *(required)* | Provider API key (never committed or logged) |
| `AI_MODEL` | *(required)* | Model name (e.g. `gemini-3.5-flash-lite`) |
| `AI_LLM_TIMEOUT_SECONDS` | `20` | Provider request timeout in seconds (`1..120`) |
| `AI_LLM_MAX_OUTPUT_TOKENS` | `512` | Max output tokens per reply (`1..8192`) |

## Troubleshooting

| Status / Error | Likely Cause & Action |
| --- | --- |
| `401 UNAUTHORIZED` | `X-Internal-Token` mismatch or service not restarted after editing `.env` |
| `400 VALIDATION_ERROR` | Request violates our input limits (missing/empty field, length limit, or extra field) |
| `502 AI_UNAVAILABLE` | See service log line `"Gemini API error ... status=N"`: `400` with `INVALID_ARGUMENT` = request field rejected for this model; `FAILED_PRECONDITION` = region or billing; `403` = key permission; `404` = model name retired or unavailable (check `AI_MODEL` against Google's current model list); `429` = quota |
| `504 AI_TIMEOUT` | Slow provider or low `AI_LLM_TIMEOUT_SECONDS` |
| `502 AI_BAD_RESPONSE` | Empty or blocked reply (see logged reason; consider raising `AI_LLM_MAX_OUTPUT_TOKENS`) |

After editing `.env`, stop the old service with `Ctrl+C` and start it again; a port `8000` bind error (`10048`) means an old instance is still running.
