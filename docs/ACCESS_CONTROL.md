# Questify — Access Control & Security Architecture

> **Status:** Day 5 Security Specification (tracks current Day 5 rules and planned Day 6–28 enforcement).
> **Roles:** `"user"` (learner) and `"admin"` (curriculum/platform administrator). Never accept `role` from the client.

---

## 1. Core Principles

1. **Deny by default:** Every `/api` route is protected by `authenticate` unless explicitly mounted as public (`GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`). Any newly added API route is automatically protected.
2. **The server is the real gate:** Express APIs, database queries, and Socket.IO handlers enforce authentication, role checks, ownership, and sequential quest unlocking.
3. **Frontend route guards are UX only:** `ProtectedRoute` and `AdminRoute` prevent accidental navigation and flash of unauthenticated UI, but never replace server enforcement.
4. **No data without authorized API responses:** Typing a protected URL directly in the browser address bar (e.g., `/dashboard`, `/missions/1`) must never expose protected data, because all protected data is fetched exclusively from authenticated API endpoints.

---

## 2. Permission Matrix (Current & Planned)

### 2.1 Frontend Page Routes (`client/src/App.jsx` & Planned)

| Route | View / Purpose | Access Level | Notes |
| --- | --- | --- | --- |
| `/` | Redirects to `/dashboard` | Public redirect | Lands on `/dashboard` (guarded) |
| `/login` | Login page | Public (guest only) | Authenticated users redirect to `/dashboard` |
| `/register` | Register page | Public (guest only) | Authenticated users redirect to `/dashboard` |
| `/dashboard` | Hero HQ | Authenticated user (`user` / `admin`) | `ProtectedRoute` |
| `/learning-path` | World Map | Authenticated user (`user` / `admin`) | `ProtectedRoute` |
| `/missions/:id` | Quest Arena & Boss Battle | Authenticated user + **Unlocked Quest** | `ProtectedRoute`; server enforces unlock via `UserProgress` |
| `/missions/:id/quiz` | Boss Battle Quiz | Authenticated user + **Unlocked Quest** | `ProtectedRoute`; server enforces unlock via `UserProgress` |
| `/ai-assistant` | AI Guide | Authenticated user (`user` / `admin`) | `ProtectedRoute` |
| `/theme-preview` | Design token preview (temporary) | Dev-only (`import.meta.env.DEV`) | Not mounted in production builds |
| `/leaderboard` *(planned)* | Arena Rankings | Authenticated user (`user` / `admin`) | `ProtectedRoute` |
| `/challenges` / `/challenges/:roomCode` *(planned)* | Peer Challenge Rooms | Authenticated user (room participant) | `ProtectedRoute`; room membership checked on server |
| `/admin/*` *(planned)* | Admin Mission Management | **Admin only** (`role === "admin"`) | `AdminRoute` |

### 2.2 Backend REST API Routes (`server/`)

| Endpoint | Purpose | Access Level | Status |
| --- | --- | --- | --- |
| `GET /api/health` | Server & DB health check | Public | Implemented (Day 3) |
| `POST /api/auth/register` | Create `"user"` account | Public | Implemented (Day 4) |
| `POST /api/auth/login` | Verify credentials, issue JWT | Public | Implemented (Day 5) |
| `GET /api/auth/me` | Get current user profile | Authenticated user (owner) | Implemented (Day 5) |
| `GET /api/worlds` | List Worlds with missions and unlock status | Authenticated user (deny by default) | Implemented (Day 9) |
| `GET /api/missions/:id` | Quest lesson & exercise (`403 QUEST_LOCKED` when locked) | Authenticated + **Unlocked Quest** (deny by default) | Implemented (Day 9) |
| `GET /api/admin/ping` | Temporary admin guard check | **Admin only** | Temporary (Day 5; remove Day 27) |
| `POST /api/quizzes/:missionId/start` | Start Boss Battle quiz (`403 QUEST_LOCKED`, `404 QUIZ_NOT_AVAILABLE`; exposes `alreadyCompleted` from server `UserProgress`) | Authenticated + **Unlocked Quest** (deny by default) | Implemented (Day 13–14) |
| `POST /api/quizzes/:missionId/submit` | Submit quiz, score server-side, store `QuizAttempt`, & complete quest atomically once | Authenticated + **Unlocked Quest** (owner, deny by default) | Implemented (Day 13–14) |
| `GET /api/progress/dashboard` *(planned)* | Hero HQ analytics & stats | **Owner only** | Planned |
| `GET /api/recommendations` *(planned)* | Personalized AI/fallback tips | **Owner only** | Planned |
| `POST /api/ai/assist` *(planned)* | AI Guide chat, hints, mistake analysis | Authenticated user | Planned |
| `GET /api/leaderboard` *(planned)* | Arena Rankings | Authenticated user | Planned |
| `POST/GET /api/challenges/*` *(planned)* | Create/join peer challenge room | Authenticated user / room participant | Planned |
| `POST/PUT/DELETE /api/admin/*` *(planned)* | Manage missions, questions, users | **Admin only** | Planned |

### 2.3 Socket.IO Events (`server/sockets/` — Planned)

| Event | Purpose | Access Level |
| --- | --- | --- |
| Handshake (`io.use`) | Verify JWT & active user before connection | Authenticated user + active account |
| `challenge:create` | Create a duel room | Authenticated user + active account |
| `challenge:join` | Join room by `roomCode` | Authenticated user + active account + room eligibility |
| `challenge:start` | Start duel match | Authenticated + active + room host/participant |
| `challenge:answer` | Submit answer during duel | Authenticated + active + verified room participant |
| `challenge:leave` | Leave room | Authenticated + verified room participant |
| `leaderboard:subscribe` | Receive live ranking updates | Authenticated user + active account |

---

## 3. Standard Error Codes

All error responses use `{ "success": false, "error": { "code": "<CODE>", "message": "<MESSAGE>" } }`.

| HTTP Status | Error Code | When Returned |
| --- | --- | --- |
| `401` | `UNAUTHORIZED` | Missing/malformed `Authorization: Bearer <token>`, wrong scheme, invalid/expired/tampered JWT, wrong algorithm, or user no longer exists in DB. Always uses one generic message. |
| `403` | `FORBIDDEN` | Authenticated active user lacks required role (e.g., `"user"` accessing `"admin"` route). |
| `403` | `ACCOUNT_DISABLED` | `user.isActive === false` (strict check) in DB. Checked on **every** protected request and at login so a disabled account is blocked immediately even with an unexpired token. |
| `403` | `QUEST_LOCKED` | User attempts to access a Quest or World Boss not unlocked in their `UserProgress`. |
| `404` | `QUIZ_NOT_AVAILABLE` | Unlocked mission has no published quiz questions yet. |
| `404` | `NOT_FOUND` | Unknown route, missing/unpublished mission, or when a user requests another user's private resource (e.g., private `QuizAttempt`, `Recommendation`, or `UserProgress` by ID). Return `404` rather than `403` to avoid leaking resource existence. |

---

## 4. Server Enforcement Rules

1. **Router-level authentication:** Public routes (`GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`) are mounted first. `authenticate` is applied at the router level to everything else under `/api`.
2. **Database-backed verification on every request:** `authenticate` verifies the HS256 JWT (`sub` = user ID), then queries MongoDB for the user with explicit field selection (`-passwordHash`). It never trusts `role` or `isActive` from the token.
3. **Role guard (`requireRole`):** Runs after `authenticate` and checks `req.user.role` against allowed roles (e.g., `requireRole('admin')`).
4. **Ownership checks:** Every user-scoped query filters by `userId: req.user.id` (never trusting a `userId` in `req.body` or `req.params` without ownership verification). Return `404` for other users' private records.
5. **Sequential unlock checks:** Mission detail and quiz endpoints verify `missionId` is in the user's `UserProgress.unlockedMissionIds` (otherwise `403 QUEST_LOCKED`).
6. **Immutable server-owned fields:** The client can **never** set `role`, `xp`, `level`, `streak`, `trophies`, `isActive`, or unlock state.
7. **Strict body validation:** Reject unexpected fields (`allowlist` keys), enforce types/lengths, and never pass raw `req.body` directly into `Model.create()` or `findByIdAndUpdate()`.

---

## 5. Frontend Enforcement Rules

1. **`ProtectedRoute` & `AdminRoute`:** Wrap protected pages in `ProtectedRoute` and admin pages in `AdminRoute` (checks `user.role === 'admin'`, otherwise redirects to `/dashboard`).
2. **Loading state (no content flash):** While `AuthContext` status is `"loading"` (verifying stored token via `GET /api/auth/me`), render a neutral loading screen in the game theme—never flash protected page content.
3. **Redirect & return path:** Unauthenticated users are redirected to `/login` with the original location saved in router state (`state={{ from: location }}`).
4. **Clean logout:** `logout()` removes `questify_token` from `localStorage` and clears all auth state.
5. **Global `401` / `403` handling:** Axios response interceptor clears the session and redirects to `/login` on `401` or `403` with `error.code === 'ACCOUNT_DISABLED'`.
6. **UI hiding is UX only:** Hide nav links a user cannot use (e.g., show only brand + Login/Register when logged out; hide Admin link for `"user"`), but never rely on hiding for security.
7. **No client-trusted role:** Store **only** the JWT string in `localStorage` (`questify_token`). Never store `user` or `role` in `localStorage`; always derive them from `GET /api/auth/me`.

---

## 6. Internal AI Service Rules (`ai-service/` — Implemented Day 15)

1. **Internal-only binding & no CORS:** `ai-service` binds to `127.0.0.1` only (never `0.0.0.0`) with no CORS middleware. The browser never calls `ai-service` directly.
2. **Header token gate:** Every route except `GET /health` requires `X-Internal-Token` matching `AI_INTERNAL_TOKEN` (>= 32 chars on startup), compared in constant time via `hmac.compare_digest` (`401 UNAUTHORIZED` on missing/invalid).
3. **No credential/JWT forwarding:** Only Express calls `ai-service`, and Express must never forward the user's JWT, passwords, or database secrets to `ai-service`.
4. **No secret leakage to browser & rate limiting:** Express must never forward the user's JWT or `AI_INTERNAL_TOKEN` to the browser and must apply per-user rate limiting before calling `POST /internal/ai-guide/chat` (Day 28).
5. **Server-owned hintLevel & task rate limiting:** Express decides `hintLevel` (never trusting client overrides) and must rate-limit per user before calling `/internal/ai-guide/hint`, `/explain`, or `/analyze-mistake` (Day 28).

---

## 7. Socket.IO Rules (Planned)

1. **Authenticate the handshake:** Verify the JWT in `io.use(...)` during connection handshake; reject unauthenticated sockets.
2. **Re-verify active account:** Re-check `isActive !== false` in the database for protected socket events so disabled users are disconnected/blocked immediately.
3. **Room membership checks:** Verify the user is eligible before joining a `Challenge` room and verify room membership on every subsequent event (`challenge:start`, `challenge:answer`, `challenge:leave`).
4. **Server-side validation:** Validate answers, timers, and scores exclusively on the server; never accept client-computed scores.

---

## 7. Implementation Roadmap Mapping

| Rule / Control | Target Roadmap Day | Status |
| --- | --- | --- |
| Password hashing (`bcryptjs`), `isActive === false` login check, strict body allowlists | Day 4 | Implemented |
| HS256 JWT issuance (`sub` only), `authenticate` (DB lookup + `isActive` check), `requireRole`, router-level deny-by-default, `/api/auth/me`, temporary `/api/admin/ping` | Day 5 | Implemented (Day 5) |
| `AuthContext`, `api.js` Bearer + `401`/`ACCOUNT_DISABLED` interceptors, `ProtectedRoute`, `AdminRoute`, dev-only `/theme-preview` | Day 5 | Implemented (Day 5) |
| Login/Register UI forms & Game HUD Navbar | Day 6 | Implemented (Day 6) |
| End-to-end Auth UI + API integration | Day 7 | Implemented (Day 7) |
| Sequential `UserProgress` unlock (`403 QUEST_LOCKED`) & router-level `authenticate` on `/api/worlds` and `/api/missions/:id` | Day 9 | Implemented (Day 9) |
| Server-side quiz scoring (`POST /api/quizzes/:missionId/start`, `/submit`), `correctIndex` exclusion, `QUIZ_NOT_AVAILABLE` | Day 13 | Implemented (Day 13) |
| Server-only atomic quest completion (`UserProgress`), one-time `User.xp` award, and sequential unlocking | Day 14 | Implemented (Day 14) |
| Internal-only FastAPI AI service (`127.0.0.1`, `X-Internal-Token` via `hmac.compare_digest`, no CORS, no browser access, no JWT forwarding) | Day 15 | Implemented (Day 15) |
| Ownership checks on progress, attempts, recommendations | Day 13–20 | Planned |
| Socket.IO handshake auth, room membership, server-side duel validation | Day 21–22 | Planned |
| Admin CRUD routes (`requireRole('admin')`) | Day 24 | Planned |
| Rate limiting on auth/API routes & removal of `/api/admin/ping` | Day 27–28 | Planned |

---

## 8. Auth Design Decisions & Trade-offs

| Decision | Pros | Cons & Mitigations |
| --- | --- | --- |
| **`Authorization: Bearer <token>` header (no cookies)** | Immune to CSRF attacks; works cleanly across separate frontend/backend origins (`localhost:5173` → `localhost:5000`) and mobile/API clients. | Client JS must attach the header manually (handled in `api.js` request interceptor). |
| **Token in `localStorage` (`questify_token` only)** | Simple persistence across reloads; no user/role stored locally so tampering with `localStorage` cannot escalate privileges. | **XSS risk:** Any injected script can read `localStorage`. **Mitigation:** Never use `dangerouslySetInnerHTML`, sanitize/escape all rendered user/AI content, keep dependencies minimal, use `helmet` headers on Express, and avoid storing sensitive user data in `localStorage`. |
| **`2h` token lifetime (`JWT_EXPIRES_IN=2h`) & no refresh tokens** | Limits exposure window if a token is leaked; keeps auth flow simple and stateless for baseline delivery. | Users must re-authenticate after 2 hours; mitigated by clear redirect to `/login` on `401`. |
| **Rate limiting deferred to Day 28** | Keeps Day 5 focused on core JWT & access control without tuning thresholds prematurely. | Auth endpoints (`/login`, `/register`) are temporarily unthrottled in local dev; must be rate-limited before production deployment on Day 28. |
