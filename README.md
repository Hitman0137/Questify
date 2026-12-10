# Questify

An AI-powered, gamified JavaScript learning platform built with the MERN stack, a dedicated Python FastAPI AI/ML service, and Socket.IO for real-time peer challenges.

## Overview

Questify turns learning core JavaScript into a neon arcade / cyber-RPG adventure. Learners explore a World Map of progressive Quests (missions), defeat Boss Battles (quizzes), earn XP, level up, unlock Trophies (achievements), get real-time guidance from an AI Guide, adaptively practice weak topics, and compete in live peer challenge rooms and Arena Rankings (leaderboards).

## Tech Stack

- **Frontend:** React + Vite (`client/`)
- **Backend API & Auth:** Node.js + Express (`server/`)
- **Database:** MongoDB Atlas (Mongoose)
- **Real-Time Challenges:** Socket.IO (`server/sockets/`)
- **AI / ML Service:** Python FastAPI (`ai-service/`) — handles LLM assistance, adaptive difficulty, and personalized recommendations

## Folder Map

```text
Questify/
├── client/
│   └── src/
│       ├── components/   # Reusable UI components
│       ├── pages/        # Route-level views
│       ├── layouts/      # Shared page layouts & navigation shell
│       ├── context/      # React context providers (auth, game state)
│       ├── services/     # API & Socket.IO client wrappers
│       └── hooks/        # Custom React hooks
├── server/
│   ├── config/           # DB & environment configuration
│   ├── controllers/      # Request handlers
│   ├── middleware/       # Auth, validation, and error middleware
│   ├── models/           # Mongoose schemas
│   ├── routes/           # Express REST routes
│   ├── sockets/          # Socket.IO challenge room handlers
│   └── utils/            # Shared backend utilities
├── ai-service/
│   ├── app/
│   │   ├── routes/       # FastAPI endpoints
│   │   ├── models/       # Pydantic request/response schemas
│   │   └── services/     # LLM & adaptive/recommendation logic
│   └── ml/               # ML helpers & scoring models
├── docs/                 # Planning, requirements, missions, wireframes, design docs
├── AGENTS.md             # Working & safety rules for all development days
├── PROGRESS.md           # 18-feature checklist & 30-day roadmap tracker
└── README.md             # Project overview & status
```

## Running the Client

```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

- **Dev server:** `http://localhost:5173/`
- **Production build:** `npm run build`
- **Unit tests:** `npm test` (runs `node --test src/utils`)
- **World Map (`/learning-path`):** Protected route loading `GET /api/worlds` via `worldService.js` (`WorldMap.jsx` + `WorldMapView.jsx`). A temporary dev-only fixture route `/dev/world-map-demo` is available when `import.meta.env.DEV` is true.
- **Mission Detail (`/missions/:id`):** Protected route loading `GET /api/missions/:id` via `missionService.js` (`QuestArena.jsx` + `MissionDetailView.jsx`), handling `403 QUEST_LOCKED`, `404 NOT_FOUND`, and `400 VALIDATION_ERROR` states. Lesson bodies use plain-text markup parsed by `client/src/utils/lessonText.js` (blank-line paragraphs, `- ` bullet lists, single-backtick inline code, and fenced `` ```js `` code blocks; `"OUTLINE"` sections show `"Lesson coming soon"`). A temporary dev-only fixture route `/dev/mission-demo` is available when `import.meta.env.DEV` is true.
- **Boss Battle Quiz (`/missions/:id/quiz`):** Protected route loading `POST /api/quizzes/:missionId/start` and submitting via `POST /api/quizzes/:missionId/submit` (`QuizPage.jsx` + `QuizResultView.jsx`), handling `403 QUEST_LOCKED`, `404 QUIZ_NOT_AVAILABLE`, `404 NOT_FOUND`, and `400 VALIDATION_ERROR`. When retaking an already completed quest (`alreadyCompleted: true`), an accessible `Replay mode` dialog warns that no extra XP will be awarded before showing questions. A temporary dev-only fixture route `/dev/quiz-demo` is available when `import.meta.env.DEV` is true.

## Running the Server

```powershell
cd server
Copy-Item .env.example .env
# Edit server/.env and set MONGODB_URI and JWT_SECRET (min 32 characters)
npm install
npm run dev
```

- **Server URL:** `http://localhost:5000/`
- **Health check:** `GET http://localhost:5000/api/health`
- **Curriculum seed:** Run `npm --prefix server run seed:curriculum` (or `-- --dry-run` to validate) to upsert and update World/Mission `lessonSections` and `exercise` fields in MongoDB without deleting existing records.
- **Quiz seed:** Run `npm --prefix server run seed:quizzes` (or `node server/scripts/seedQuizzes.js --dry-run` to validate) to upsert World 1 quiz questions by `{ mission, key }` after curriculum is seeded.
- **Day 13 smoke test:** With the server running and both seeds applied, run `powershell -ExecutionPolicy Bypass -File server/scripts/smoke-day13.ps1`.
- **Day 14 smoke test:** With the server running and both seeds applied, run `powershell -ExecutionPolicy Bypass -File server/scripts/smoke-day14.ps1`.

## Running the AI Service (`ai-service/`)

- Internal-only Python 3.12 FastAPI service bound to `127.0.0.1:8000` (no CORS; called only by Express with `X-Internal-Token`).
- Setup & run instructions: see [ai-service/README.md](./ai-service/README.md).
- Quick start: `cd ai-service`, activate/use `.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload`, tests: `ai-service\.venv\Scripts\python.exe -m pytest -q ai-service/tests`, smoke: `powershell -ExecutionPolicy Bypass -File ai-service/scripts/smoke-day15.ps1` (and `smoke-day16.ps1` for live AI Guide chat).
- **JWT Env Variables:** `JWT_SECRET` (required, minimum 32 characters), `JWT_EXPIRES_IN` (optional, defaults to `2h`)
- **Auth Header:** Send `Authorization: Bearer <token>` on protected `/api/*` requests

### Current Auth & Protected Endpoints

- `GET /api/health` — Public server and MongoDB status
- `POST /api/auth/register` — Public user registration (`role: "user"`, no token)
- `POST /api/auth/login` — Public login returning `{ token, user }` (HS256 JWT, `sub` only)
- `GET /api/auth/me` — Protected (`authenticate`); returns the active DB user
- `GET /api/worlds` — Protected (`authenticate`); returns `{ worlds, finalProjectUnlocked, nextMissionId }` for all published worlds with missions and unlock status
- `GET /api/missions/:id` — Protected (`authenticate`); returns mission with lesson sections, exercise, and unlock status (`403 QUEST_LOCKED` when locked)
- `POST /api/quizzes/:missionId/start` — Protected (`authenticate`); returns published quiz questions without `correctIndex` or `explanation` (`403 QUEST_LOCKED` when locked, `404 QUIZ_NOT_AVAILABLE` when unpopulated)
- `POST /api/quizzes/:missionId/submit` — Protected (`authenticate`); validates and scores answers server-side, stores a `QuizAttempt`, atomically marks `UserProgress` completed on first pass (awarding `xpReward` once and unlocking the next mission), and returns score, pass status, explanations for incorrect/unanswered questions, and `completion` info
- `GET /api/admin/ping` — Protected (`authenticate` + `requireRole("admin")`); temporary Day 5 guard check (to be removed on Day 27)

### Client Auth Flow (Login & Register)

- **Login (`/login`):** Validates inputs client-side, trims/lowercases `email` (never alters `password`), calls `POST /api/auth/login`, stores only the JWT in `localStorage` (`questify_token`), loads the user via `GET /api/auth/me`, and redirects to the validated return path or `/dashboard`.
- **Register (`/register`):** Validates `username` (3–30 `[A-Za-z0-9_]`), `email`, `password` (8–72 UTF-8 bytes), and `confirmPassword` locally, sends only `{ username, email, password }` to `POST /api/auth/register`, then automatically logs the hero in and redirects to `/dashboard` (or `/login` with `"Hero created! Please log in."` if auto-login fails).
- **Session & Redirects:** `ProtectedRoute` and `PublicOnlyRoute` prevent protected-content flashes, Axios attaches `Authorization: Bearer <token>` and clears expired/disabled sessions with a `"Your session ended. Please log in again."` banner, and `Navbar` + `HeroHQ` display the real user from `/api/auth/me`.

## Status

- **Current Phase:** Day 9 Complete — Learning Path & Mission APIs implemented with full curriculum seeding
- **Application Code:** `authService.js`, `AuthContext`, route guards (`ProtectedRoute`, `PublicOnlyRoute`, `AdminRoute`), Login/Register forms wired to Express JWT auth, Game HUD Navbar, and Hero HQ UI (`client/src/data/dashboardPlaceholder.js`) in `client/`; Express JWT auth & deny-by-default `/api` protection in `server/`
- **API Endpoints:** `GET /api/worlds`, `GET /api/missions/:id` (protected by router-level `authenticate`)
- **Repository:** https://github.com/Hitman0137/Questify
