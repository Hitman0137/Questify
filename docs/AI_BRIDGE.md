# Questify — Node-to-FastAPI AI Bridge (Day 21)

## 1. Endpoint Map
| `ai-service` Route | Node Bridge | Access / Notes |
| --- | --- | --- |
| `POST /internal/adaptive/next-difficulty` | `POST /api/ai/adaptive-difficulty` | Learner (`authenticate` + unlocked mission + rate limit) |
| `POST /internal/ai-guide/hint` | `POST /api/ai/hint` | Learner (`authenticate` + unlocked mission + rate limit) |
| `POST /internal/ai-guide/analyze-mistake` | `POST /api/ai/analyze-mistake` | Learner (`authenticate` + unlocked mission / own attempt + rate limit) |
| `POST /internal/recommendations` | `GET /api/ai/recommendations` | Learner (`authenticate` + rate limit; own data only) |
| `POST /internal/recommendations/boss-mix` | `getBossMixWeights()` (internal only) | **No HTTP route**; internal server helper for Day 26 boss session |

## 2. Auth, Rate Limits & Secret Handling
- All `/api/ai/*` routes sit behind `authenticate` (DB-backed JWT check, `401 UNAUTHORIZED` without valid token, `403 ACCOUNT_DISABLED` if disabled) and `createUserRateLimiter` (`30` requests / `60 s` per `req.user.id`, returning `429 RATE_LIMITED`).
- `AI_SERVICE_URL`, `AI_INTERNAL_TOKEN`, and `AI_SERVICE_TIMEOUT_MS` (`5000 ms` default) are read **only** in `server/services/aiClient.js`.
- `AI_INTERNAL_TOKEN` is attached server-side via `X-Internal-Token` and is **never** logged, returned to the browser, or placed in error messages.

## 3. Validation, IDOR & Data Minimisation
- Request bodies are validated with strict key allowlists (`400 VALIDATION_ERROR` on unknown fields, invalid ObjectIds, or oversized strings).
- Learners can only query their own attempts and unlocked missions (`404 NOT_FOUND` for missing or foreign `attemptId`; `403 QUEST_LOCKED` for locked missions).
- Outgoing payloads to `ai-service` include only `userId`, `missionId`, attempt summaries, topic/mission stats, mission title/description, `learnerCode`, `hintLevel`, and `errorOutput` — **never** `email`, `username`, `passwordHash`, or JWTs.
- Upstream responses are size-capped (`64 KB`), strictly validated, and stripped of unknown fields. No retries on `POST`.

## 4. Fallbacks (`source: "ai"` | `"fallback"`)
AI downtime, timeouts, non-2xx responses, or malformed upstream payloads never block quest progress:
- **Adaptive difficulty:** falls back to mission's `currentDifficulty` (`source: "fallback"`).
- **Hint:** falls back to `mission.exercise.hint` or first `lessonSections` body, else `"Hint unavailable right now — review the lesson examples and try again."` (`200`, `source: "fallback"`).
- **Mistake analysis:** falls back to generic troubleshooting message (`200`, `source: "fallback"`).
- **Recommendations:** falls back to plain DB logic using only the learner's own unlocked curriculum order + lowest-accuracy topic from `QuizAttempt` (`200`, `source: "fallback"`).
