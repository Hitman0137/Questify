# Questify — AI & ML Features Plan

## Architecture & Build Principles

1. **Service Boundary:**
   - **Python FastAPI (`ai-service/`):** Handles AI and ML logic **only** (LLM prompt orchestration, adaptive difficulty calculation, and recommendation scoring). It does **not** manage user authentication, JWTs, XP, or primary database writes.
   - **Node.js / Express (`server/`):** Owns authentication, REST APIs, MongoDB Atlas persistence (`User`, `Mission`, `Question`, `QuizAttempt`, `UserProgress`), XP/level rewards, and Socket.IO. Express calls `ai-service` over internal HTTP and returns sanitized results to `client/`.
2. **Baseline-First Rule:**
   - Build a clean, deterministic, working baseline of every core AI/ML feature first (reliable endpoints, clear contracts, graceful fallbacks), then iteratively improve intelligence and model sophistication.

---

## Feature 1: AI Learning Assistant (LLM API)

### Purpose
Provide an interactive **AI Guide** that helps learners understand JavaScript concepts, get unstuck during exercises or quizzes without immediately giving away answers, and understand why an answer was wrong.

### Capabilities
1. **Concept Explanation:** Explains JavaScript topics in beginner-friendly language with concise, runnable examples.
2. **Progressive Hints:** Gives step-by-step nudges based on the current mission/question without spoiling the final solution on the first request.
3. **Mistake Analysis:** Compares the user's incorrect answer with the expected concept/answer and explains the misconception.

### Contract
- **Client → Express:** `POST /api/ai/assist`
- **Express → FastAPI:** `POST /ai/assist`
- **Inputs:**
  - `mode`: `"explain" | "hint" | "analyze_mistake"`
  - `prompt`: string (user question, e.g., `"Explain JavaScript closures with an example."`)
  - `context` (optional): `{ missionId, missionTitle, topicTag, questionText, userAnswer, correctAnswer, attemptNumber }`
- **Outputs:**
  - `reply`: markdown-formatted explanation, hint, or mistake breakdown
  - `codeExample`: optional isolated JS snippet
  - `followUpSuggestion`: optional short next question or practice tip
  - `source`: `"llm" | "fallback"`
- **Data Used:** User prompt, active mission/topic metadata, and (in `analyze_mistake` mode) the specific question and submitted wrong answer.

### Demo Scenario
- **User Prompt:** `"Explain JavaScript closures with an example."`
- **Flow:**
  1. Learner opens the **AI Guide** page (or clicks *Ask AI Guide* from Mission 5).
  2. React sends the prompt to Express `POST /api/ai/assist` with JWT header.
  3. Express validates the user, attaches optional mission context, and forwards the payload to FastAPI `POST /ai/assist`.
  4. FastAPI builds a structured JavaScript-tutor system prompt, calls the LLM API, and returns a clear explanation of lexical scope + a short counter/multiplier closure example.
  5. If the LLM API is unavailable or rate-limited, FastAPI returns a clean fallback response (`source: "fallback"`) with HTTP 200/503 handling so the UI never crashes.

### AI Guide chat contract (Day 16)
- **Endpoint:** `POST /internal/ai-guide/chat` (internal `X-Internal-Token` required)
- **Request:** `{ "message": string, "history"?: [{ "role": "user" | "assistant", "content": string }] }`
  - Limits: `message` 1–2000 non-whitespace chars; `history` max 10 turns, each `content` 1–2000 non-whitespace chars (`"system"` role rejected).
- **Response (`200`):** `{ "success": true, "data": { "reply": string, "model": string, "usage": { "inputTokens": number, "outputTokens": number } } }`
- **Error Codes:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `504 AI_TIMEOUT`, `502 AI_UNAVAILABLE`, `502 AI_BAD_RESPONSE` (uniform `{ success: false, error: { code, message } }` with generic messages).

### AI Guide task contract (Day 17)
- **Endpoints:** `POST /internal/ai-guide/hint`, `POST /internal/ai-guide/explain`, `POST /internal/ai-guide/analyze-mistake` (internal `X-Internal-Token` required; `extra="forbid"`).
- **Requests & Limits:**
  - `/hint`: `{ missionTitle (1..200), missionDescription (1..2000), learnerCode (1..5000), hintLevel (strict integer 1..3) }`
  - `/explain`: `{ code? (<=3000), topic? (<=3000) }` (at least one non-empty required)
  - `/analyze-mistake`: `{ missionTitle (1..200), missionDescription (1..2000), learnerCode (1..5000), errorOutput? (<=2000) }`
- **Hint Levels:** `1` = gentle nudge/question (no code); `2` = stronger pointer to concept/area (no full solution); `3` = tiny fragment/pseudocode for one step (never the complete solution).
- **Response (`200`) & Errors:** Same shape and error codes as `/internal/ai-guide/chat`.

---

## Feature 2: Adaptive Learning (Difficulty Adjustment)

### Purpose
Keep Boss Battles (quizzes) engaging and appropriately pitched by automatically adjusting question difficulty (`easy`, `medium`, `hard`) based on the learner's recent performance.

### Contract
- **Express → FastAPI:** `POST /ai/adaptive/next-difficulty`
- **Inputs:**
  - `userId`: string
  - `missionId`: string
  - `recentAttempts`: array of recent `QuizAttempt` summaries (`{ questionId, topicTag, difficulty, isCorrect, timeTakenSec, createdAt }`)
  - `currentDifficulty`: `"easy" | "medium" | "hard"` (optional)
- **Outputs:**
  - `recommendedDifficulty`: `"easy" | "medium" | "hard"`
  - `confidence`: float (`0.0` – `1.0`)
  - `topicWeights`: map of `{ topicTag: priorityScore }` prioritizing topics where accuracy is lower
  - `reason`: short human-readable explanation (e.g., `"2 consecutive correct medium answers — stepping up to hard"`)
- **Data Used:** `QuizAttempts` history stored in MongoDB (specifically `topicTag`, `difficulty`, `isCorrect`, and recency).

### Baseline vs. Iterative Improvement
- **Working Baseline (Phase 1):** Rule-based sliding window over the last 3–5 `QuizAttempts`:
  - Accuracy ≥ 80% or 2 consecutive `medium` correct → step up (`easy → medium → hard`).
  - Accuracy ≤ 40% or 2 consecutive wrong → step down (`hard → medium → easy`).
  - Otherwise maintain current difficulty.
- **Improved Intelligence (Phase 2):** Exponential decay weighting by recency and per-topic mastery estimation (simple logistic/IRT or scikit-learn classifier trained on synthetic/accumulated attempt features in `ai-service/ml/`).

### Demo Scenario
- **Flow:**
  1. Learner misses two `medium` questions tagged `closures` in Mission 5.
  2. Before serving the next adaptive question (or practice round), Express queries `QuizAttempts` from MongoDB and calls FastAPI `POST /ai/adaptive/next-difficulty`.
  3. FastAPI returns `recommendedDifficulty: "easy"` with higher priority weight on `closures`.
  4. Express selects an `easy` `closures` question so the learner builds confidence before stepping back up to `medium`.

### Day 18 contract (Adaptive Difficulty)
- **Endpoint:** `POST /internal/adaptive/next-difficulty` (internal `X-Internal-Token` required; `extra="forbid"`).
- **Request:**
  - `userId`: non-blank string (`1..64` chars)
  - `missionId`: non-blank string (`1..64` chars)
  - `recentAttempts`: array of `0..50` items, ordered **oldest first, newest last** (the last item is the most recent attempt), each `{ questionId (1..64), topicTag (1..64), difficulty ("easy" | "medium" | "hard"), isCorrect (strict bool), timeTakenSec (finite number 0..3600), createdAt? (ISO datetime) }`. Express must sort `recentAttempts` ascending by `createdAt` before sending (Day 21).
  - `currentDifficulty`: `"easy" | "medium" | "hard"` (optional, defaults to `"easy"`)
- **Response (`200`):** `{ "success": true, "data": { "recommendedDifficulty": "easy" | "medium" | "hard", "confidence": float (0..1), "topicWeights": { "<topicTag>": float (0..1) }, "reason": string } }`
- **Error Codes:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `503 MODEL_NOT_READY` (uniform `{ success: false, error: { code, message } }` with generic messages).
- **Model Artifact:** Deterministic multinomial logistic weights in `ai-service/app/services/ml/adaptive_model.json` generated by `ai-service/scripts/train_adaptive_model.py` (`seed=42`).

---

## Feature 3: Personalized Recommendations

### Purpose
Guide learners on what to do next in **Hero HQ** and the **World Map** by surfacing weak JavaScript topics and recommending the highest-impact next mission or review drill.

### Contract
- **Client → Express:** `GET /api/recommendations`
- **Express → FastAPI:** `POST /ai/recommendations`
- **Inputs:**
  - `userId`: string
  - `completedMissions`: list of completed `missionId` / `order` values from `UserProgress`
  - `unlockedMissions`: list of currently unlocked missions
  - `topicStats`: aggregated accuracy & attempt counts per `topicTag` derived from `QuizAttempts`
- **Outputs:**
  - `recommendations`: ordered list (top 3) of `{ type: "review_topic" | "retry_mission" | "next_mission", title, targetMissionId, topicTag, reason, priority }`
  - `weakTopics`: list of `{ topicTag, accuracy, attempts }` below mastery threshold (e.g., `< 70%`)
- **Data Used:** `UserProgress` (completed & unlocked missions) and aggregated `QuizAttempts` performance grouped by `topicTag`.

### Baseline vs. Iterative Improvement
- **Working Baseline (Phase 1):** Deterministic scoring:
  - Identify topics with accuracy `< 70%` and ≥ 2 attempts as `weakTopics`.
  - Recommend `"review_topic"` for the weakest topic, `"next_mission"` for the highest unlocked uncompleted mission, and `"retry_mission"` if a completed mission had a low score.
- **Improved Intelligence (Phase 2):** Weighted mastery decay + collaborative/prerequisite graph scoring in `ai-service/ml/` (e.g., flagging weak `functions` before recommending `closures`).

### Demo Scenario
- **Flow:**
  1. Learner has completed Missions 1–3 (`variables`, `operators-conditionals`, `functions`), unlocked Mission 4 (`arrays-loops`), and scored `40%` on questions tagged `loop-control` during practice.
  2. Learner visits **Hero HQ** (Dashboard).
  3. Express fetches `UserProgress` and topic stats from MongoDB and calls FastAPI `POST /ai/recommendations`.
  4. FastAPI flags `loop-control` (`40%`) as a weak topic and returns:
     1) **Review Topic:** *Practice `loop-control` drills in Arrays & Loops*
     2) **Next Mission:** *Continue Quest 4: Arrays & Loops*
     3) **Ask AI Guide:** *Get a quick refresher on `for` vs `while` loops*
  5. Hero HQ displays these cards with one-click navigation into the Quest Arena or AI Guide.

### Day 19 contract (Recommendations & Boss-Mix Weights)
- **Endpoints (both require `X-Internal-Token`, `extra="forbid"`):**
  - `POST /internal/recommendations` — personalized `weakTopics` (`accuracy < 0.70`, `attempts >= 2`) and top-3 `recommendations` (`review_topic`, `next_mission`, `retry_mission`), blending Day 18 recency-weighted `recentAttempts` when available (`source: "ml" | "fallback"`).
    - Example request: `{ "userId": "u1", "completedMissions": ["m1"], "unlockedMissions": ["m1","m2"], "topicStats": [{ "topicTag": "loops", "accuracy": 0.4, "attempts": 5 }], "missionScores": [{ "missionId": "m1", "score": 65 }], "recentAttempts": [...], "difficultyFilter": "easy" }`
    - Example response (`200`): `{ "success": true, "data": { "recommendations": [...], "weakTopics": [...], "source": "ml" } }`
  - `POST /internal/recommendations/boss-mix` — returns deterministic non-negative `{ concept, weight }` pairs summing to `1.0` (floor `0.05` before normalization; higher weight = weaker concept). Equal weights when no attempts exist or model is unavailable (`source: "fallback"`).
    - Example request: `{ "concepts": [{ "concept": "variables", "attempts": 5, "accuracy": 1.0 }, { "concept": "loops", "attempts": 6, "accuracy": 0.2 }], "recentAttempts": [...], "difficultyFilter": "easy" }`
    - Example response (`200`): `{ "success": true, "data": { "weights": [{ "concept": "loops", "weight": 0.89473684 }, { "concept": "variables", "weight": 0.10526316 }], "source": "ml" } }`
- **Easy Filter:** `difficultyFilter="easy"` filters `recentAttempts` (which carry `difficulty`); aggregate `topicStats`/`concepts` and `Question` bank filtering remain a **Day 25 follow-up**.
- **Privacy & Fallback:** `/boss-mix` accepts only concept IDs and aggregate stats (no `userId`/PII); neither endpoint logs secrets or request bodies, and both degrade cleanly to `source: "fallback"` (`200`) if the ML model is unavailable. Error codes: `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.
