# Questify — Guide-First Quest Flow (Day 22)

## 1. Data Shapes (`Mission` & `UserProgress`)
- `Mission.lessonSections[]`: `{ heading, body, concept? }` — guide cards are derived directly from `lessonSections` (no duplication).
- `Mission.exercise.blanks[]`: `{ prompt, codeTemplate, answers: string[][] }` — `answers` stay server-side only and are never returned to the client.
- `Mission.exercise.tests[]`: JSON-serialisable discriminated test cases (no code strings, no `eval`):
  - `{ type: "call", fn, args, expected }`
  - `{ type: "variable", name, expected }`
  - `{ type: "output", expected: string[] }`
- `Mission.exercise.solution`: `select: false`, never returned by any API endpoint.
- `UserProgress.guideProgress`: `{ viewedCards: number[], skipped: boolean, completedGuide: boolean }` (`completedGuide` is the Scholar bonus flag; XP is applied in Day 25).

## 2. Endpoints
All routes sit behind `authenticate` (DB-backed JWT) and `createUserRateLimiter` (`60` req / `60 s` per user). Locked, missing, or foreign missions return `404 NOT_FOUND`.

| Method & Path | Purpose | Rate Limit |
| --- | --- | --- |
| `GET /api/missions/:id/play` | Guide cards, blanks (without `answers`), tests (without `solution`), and `guideProgress` | `60/min` per user |
| `POST /api/missions/:id/guide` | Idempotently save `{ cardsViewed, skipped }` and compute `completedGuide` | `60/min` per user |
| `POST /api/missions/:id/blanks/check` | Server-side trimmed, case-sensitive check returning per-blank `{ correct }` only | `60/min` per user |
| `GET /api/missions/:id/guide/recap` | Return up to `3` recap cards (unviewed/skipped first, then weak concept, else first cards) | `60/min` per user |

## 3. Trust Note & Day 23 Hook
- Day 23 executes and judges learner code in a browser Web Worker sandbox; because client-reported pass/fail payloads can be forged, XP rewards are capped, diminishing on replay, and rate-limited server-side in Days 23–25.
- On a lost life or defeat, the Day 23 battle session calls `GET /api/missions/:id/guide/recap` to surface up to 3 targeted guide cards (never blocked by an AI outage).

**Untrusted Client Results (Day 23A):** Sandbox execution happens entirely in the learner's own browser, so any pass/fail result can be forged and nothing in the sandbox sends results to the server; XP and progress stay capped and rate-limited on the server later (Day 25).

**Server-Side Lives & Battle Session (Day 23B):** `UserProgress.battleSession` tracks `lives` (default `3`), `attempts`, and `status` (`active | defeated | cleared`) on the server behind `authenticate`, per-user rate limiting, and a 1-second attack cooldown; because browser sandbox results are untrusted, `battle/attack` updates lives and flags only, while XP and mission completion arrive on Day 25 with server-side caps.

**Battle Scene (Day 24):** The Step 3 canvas battle scene is visual only (no XP, stars, completion, or server calls).

## 4. Day 25: Server-Only Rewards, Levels, Stars & Trophies
- **XP Formula (`server/utils/rewards.js`):**
  - `base`: `easy` = `20`, `medium` = `35`, `hard` = `50` (unknown defaults to `easy`).
  - `accuracy`: `3` lives = `1.0`, `2` lives = `0.8`, `1` life = `0.6`, `0` lives = `0` XP.
  - `speedBonus`: `0` when `elapsedMs < 5000` (server clock `nowFn() - battleSession.startedAt`); otherwise up to `+20%` of `base`, decreasing linearly to `0` at `300000` ms.
  - `hintsUsed`: `-5` per hint used in the active battle session (`battleSession.hintsUsed`, capped at `10`).
  - Floor: never drops below `50%` of `base * accuracy`, floored to a non-negative integer.
- **Levels, Stars & Trophies:**
  - `starsFromLives(lives)` = `clamp(lives, 1, 3)`.
  - `xpForLevel(L) = 40 * (L - 1)^2`; `levelFromXp(xp) = 1 + floor(sqrt(max(0, xp) / 40))`.
  - Trophies (`User.trophies[]`, unique): `first_clear` (`>= 1` clear), `flawless` (`3` stars), `five_clears` (`>= 5` clears).
- **Caps & First-Clear-Only Rule:**
  - **First-clear-only:** XP is awarded only when `UserProgress.xpAwarded === 0` (replays update `bestStars` and can unlock `flawless` if not yet owned, but award `0` XP).
  - **Daily XP Cap:** `500` XP per UTC day (`yyyy-mm-dd`), resetting automatically when the UTC day changes.
  - **Atomic Claim & Concurrency:** `recordBattleAttack` atomically claims `battleSession.status: 'active' -> 'cleared'` so parallel clear requests pay at most once, and updates `User` XP/level/trophies with optimistic concurrency (up to 3 retries).
- **Hardening & Endpoints:**
  - `POST /api/missions/:id/battle/attack` requires `total === mission.exercise.tests.length` when tests exist, returning `400 INVALID_TOTAL` otherwise.
  - `GET /api/me/progress` (behind `authenticate` + per-user rate limit) returns `{ totalXp, level, xpIntoLevel, xpForNextLevel, trophies, clears }` for the logged-in user only.
- **Trust Note:** Because browser sandbox execution and pass/fail judging can be forged by the client, all rewards are computed and bounded server-side by unlocked missions, first-clear-only XP, the `500` XP/day cap, `INVALID_TOTAL` validation, and server-clock timing.

## 5. Day 26: World 1 Boss Fight (3 Phases)
- **Server-Owned Boss Session:** Stored on `UserProgress.battleSession` (`bossPhase: 1..3`, `bossHp: 0..3`, shared `lives: 0..3`).
- **Adaptive Phase Questions & Fallback:** Phases `1` and `2` serve one multiple-choice question each across distinct concepts ranked by `aiBridgeService.getBossMixWeights` (falling back to fixed concept order when AI is unavailable). `correctIndex` never leaves the server.
- **Endpoints (`/api/missions/:id/boss/*`, behind `authenticate`, `questFlowLimiter`, ObjectId validation, and `404` for locked/missing/foreign missions):**
  - `POST /start`: starts or resumes the boss session (resets lives/phase/bossHp after `defeated`).
  - `GET /phase`: returns the current phase (`1..3`), `bossHp`, `lives`, and sanitized question (or combo prompt in phase `3`).
  - `POST /answer`: validates `{ phase, choice }`; correct advances phase and drops `bossHp`; wrong costs `1` life (`0` lives = `defeated` with recap).
  - `POST /combo`: phase `3` final code exercise (`{ passedCount, total }`, `INVALID_TOTAL` enforced, `1` s cooldown); clearing all tests atomically claims `cleared`, sets `bossHp: 0`, and awards XP via `computeXp(..., { isBoss: true })` (`1.5x` boss multiplier, bounded by first-clear-only and `500` XP/day cap).

## 6. Day 27A: Worlds 2–5 Multiple-Choice Battle & World Config
- **Per-World Config (`server/utils/worldConfig.js`):** Centralizes `worldNumber`, `heroName`, `enemyNames`, `bossName`, and `themeId` for Worlds 1–5; returned as non-secret `worldConfig` on `GET /api/missions/:id/play` alongside `battleMode` (`'code'` for World 1, `'mc'` for Worlds 2–5).
- **Server-Side MC Mode (`server/data/world{2,3,4,5}QuestQuestions.js`, `world{2,3,4,5}BossQuestions.js`):**
  - Quests in Worlds 2–5 use `POST /api/missions/:id/battle/start` and `POST /api/missions/:id/battle/answer` (`{ choice }`). Wrong answers cost `1` life (`0` = `defeated`); answering all `N` questions clears the quest and awards XP via `applyClearRewards`.
  - Bosses in Worlds 2–5 use `POST /api/missions/:id/boss/{start,phase,answer}` across `3` distinct-concept MC phases (`correctIndex` never leaves the server). World 1 code/combo flow is unchanged.
