# Questify â€” Progress Tracker

## 18-Feature Checklist

- [x] 1. User registration & login
- [x] 2. JWT authentication & protected dashboard
- [ ] 3. JavaScript learning path (World Map)
- [ ] 4. Full JavaScript curriculum (5 Worlds, 27 Quests, World Bosses & Final Project; World 1 baseline)
- [ ] 5. Interactive lessons & quizzes (Boss Battles)
- [ ] 6. Mission completion & sequential unlocking
- [ ] 7. XP, levels, streaks & achievements (Trophies)
- [ ] 8. AI Learning Assistant (AI Guide)
- [ ] 9. AI explanations, hints & mistake analysis
- [ ] 10. Adaptive difficulty (based on QuizAttempts)
- [ ] 11. Personalized recommendations (weak topics & progress)
- [ ] 12. Progress analytics dashboard (Hero HQ)
- [ ] 13. Real-time peer challenge rooms (Socket.IO)
- [ ] 14. Live leaderboard (Arena Rankings)
- [ ] 15. Admin mission management
- [ ] 16. Responsive interface (neon arcade / cyber-RPG)
- [ ] 17. Production deployment
- [ ] 18. README & documentation

---

## 30-Day Roadmap

| Day | Focus | Planned Deliverables | Status |
| --- | --- | --- | --- |
| 1 | Foundation & Planning | Folder structure, root docs, requirements, AI plan, draft missions, wireframes, design direction, Stitch tokens, GitHub sync | Complete (Push pending Step 7) |
| 2 | Frontend Setup & Game Theme | React + Vite (JS) scaffold in `client/`, Tailwind v4 tokens (`DESIGN.md`), Fontsource fonts, routing skeleton, `api.js`, `.env.example` | Complete |
| 3 | Backend & DB Setup | Express server scaffold, MongoDB Atlas connection, health route, `.env.example` | Complete |
| 4 | Database Design & Auth APIs (Register/Login) | `docs/DATABASE_DESIGN.md`, `User` model, `POST /api/auth/register`, `POST /api/auth/login` with `bcryptjs` (no JWT) | Complete |
| 5 | JWT Authentication & Protected Routes | `docs/ACCESS_CONTROL.md`, HS256 JWT login, `authenticate` & `requireRole` middleware, `/api/auth/me`, `AuthContext` & route guards (no forms) | Complete |
| 6 | Login, Register, Navbar & Dashboard UI | Login/Register forms, Game HUD Navbar, Hero HQ dashboard UI | Complete |
| 7 | Auth Integration & Testing | Connect frontend and backend auth APIs, end-to-end authentication testing | Complete |
| 8 | LearningPath, Mission & UserProgress Schemas | Mongoose schemas for LearningPath, World, Mission, UserProgress & indexes; DATABASE_DESIGN.md updated | Complete |
| | Database | New collections: LearningPath, World, Mission, UserProgress with schemas, indexes, and relationships; ER diagram in DATABASE_DESIGN.md | Complete |
| 9 | Learning Path & Mission APIs | Learning path list, unlock status, mission detail & lesson endpoints | Complete |
| 10 | Learning Path Listing UI (World Map) | World Map UI showing Worlds, sequential Quests (locked/unlocked/completed), and World Bosses | Complete |
| 11 | Mission Detail UI (Quest Arena) | Quest Arena page with briefing, lesson tabs, and locked-quest gate | Complete |
| 12 | JavaScript Lessons & Exercises | Interactive lesson viewer and practical exercise flow in Quest Arena | Complete |
| 13 | Quizzes & Answer Submission (Boss Battle) | Quiz engine backend, answer submission, scoring, and QuizAttempts storage | Complete |
| 14 | Mission Completion, Locking & Unlocking | Sequential mission unlock logic, World Boss gatekeeping, and completion tracking | Complete |
| 15 | Python FastAPI AI Service | `ai-service` FastAPI skeleton, health check, and service contracts | Complete |
| 16 | LLM Assistant (AI Guide) | LLM integration for JavaScript Q&A and AI Guide chat endpoint/UI | Complete |
| 17 | AI Explanations, Hints & Mistake Analysis | AI-powered concept explanations, in-arena hints, and mistake analysis | Complete |
| 18 | Adaptive Difficulty | Python adaptive difficulty scorer using `QuizAttempts` history | Complete |
| 19 | Recommendations | Weak-topic & next-quest personalized recommendations in FastAPI + fallback; expose weak-concept weights for the boss question mix; easy-difficulty filter if the data allows (`POST /internal/recommendations`, `POST /internal/recommendations/boss-mix`; `recentAttempts` easy filter, question-level filter is Day 25 follow-up) | Complete |
| 20 | Game Foundation & Warp Transition | Pixel canvas engine (480x270, integer scaling), art style rules, asset manifest with placeholder sprites, scene state machine, smooth full-screen hyperspace page transition (route guards untouched); built `client/src/game/{engine,assets,state,ui,transition,demo}`, `/dev/game-demo`, `SpecialMeter`, `Hearts`, `useWarpNavigate` on login -> dashboard, `docs/ART_STYLE.md` | Complete |
| 21 | Connect AI with MERN Backend | Node-to-FastAPI bridge wiring adaptive difficulty, hints, mistake analysis and recommendations (service token stays server-side); bridge routes with ai-service fallbacks, see docs/AI_BRIDGE.md | Complete |
| 22 | Guide-First Quest Flow (World 1) | lessonSections as skippable guide cards, fill-in-the-blank then free typing, test cases for World 1's 6 quests + boss, guide-skip tracking and re-recommendation on defeat | Complete; see docs/QUEST_FLOW.md |
| 23 | Code Sandbox, Run vs Attack & Lives | Web Worker sandbox with time limit, tests-based judging, free Run vs life-costing Attack, server-side battle session with 3 lives, restart only the failed quest/boss round; special meter state kept server-side in the battle session | Complete; see docs/QUEST_FLOW.md |
| 24 | Battle Screen (Quest Arena) | Canvas battle scene with placeholder hero/enemy sprites, health bars, hit-stop and particles, enemy question pause overlay (code mode and multiple-choice mode), mouse-shooting reward phase; special meter UI, SPECIAL button and one-question overlay; bullet hit detection, enemy hurt/die and scrolling quest flow prototyped in the dev demo (Day 20B), wired to server outcomes in Days 23-25 | Complete |
| 25 | XP, Levels, Stars & Trophies | Server-side XP (accuracy x capped speed bonus minus hint cost, diminishing repeats), mastery stars, Special ability meter (fills on correct Attacks, easy related question to fire it, no life lost on a wrong answer), levels and Trophy unlock rules | Complete |
| 26 | World 1 Boss Fight | 3-phase boss with mixed concepts via the adaptive scorer, final combo code, pre-written taunts, AI mentor hints after 2 lost lives, weak-concept recap on defeat; special usable in boss phases (the boss only dies to the final combo code) | Complete |
| 27 | Worlds 2-5 on the Engine | Multiple-choice battle mode for the 4 other seeded worlds, per-world hero, theme palette and boss placeholders, hero unlock after each boss, World Map update | Pending |
| 28 | Hero HQ & Profile (Light) | Replace dashboardPlaceholder with real data, Recharts topic accuracy and XP charts, profile page with stats and Trophies | Pending |
| 29 | Testing, Hardening & Deployment | Per-user rate limiting, abuse-case audit, end-to-end verification, production env configs and deployment | Pending |
| 30 | Responsive UI, Docs & Final Demo | Mobile/responsive polish, art swap-in, bug fixes, README, final testing and presentation prep | Pending |

## Backlog after Day 30

- Socket.IO challenge rooms, timed duels, live scores and Arena Rankings leaderboard (old Days 24â€“26)
- Admin module with removal of the temporary `/api/admin/ping` (old Day 27)
- World 6 (Almighty) content and the final project
- Code-mode tests for Worlds 2â€“5
- Custom art beyond World 1
- Extra animations and gestures

---

## Day 1 Completion Checklist

- [x] Environment inspection (`node`, `npm`, `git`, `python`, `gcloud`; `gh` optional/not installed)
- [x] Git & GitHub remote check (`main`, `origin -> https://github.com/Hitman0137/Questify.git`, empty remote verified)
- [x] Project folder structure & root docs (`.gitignore`, `README.md`, `AGENTS.md`, `PROGRESS.md`)
- [x] Functional/non-functional requirements & AI feature plan (`docs/REQUIREMENTS.md`, `docs/AI_FEATURES.md`)
- [x] Draft missions, wireframes & design direction (`docs/MISSIONS.md`, `docs/WIREFRAMES.md`, `docs/DESIGN_DIRECTION.md`)
- [x] Stitch design tokens & direction check (`docs/DESIGN.md`)
- [ ] Initial push to `origin/main` (pending explicit approval in Step 7)

---

## Day 2 Completion Checklist

- [x] Git & Node (`v26.13.1`) / Vite (`8.4.1`) / Tailwind (`4.3.5`) compatibility check
- [x] React + Vite (JavaScript) scaffolded in `client/` preserving all 6 `client/src/*/.gitkeep` folders
- [x] Installed `react-router-dom`, `axios`, `tailwindcss`, `@tailwindcss/vite`, and Fontsource fonts (`Pixelify Sans`, `Silkscreen`, `Spline Sans Mono`, `Inter`)
- [x] Configured Tailwind v4 `@theme` game tokens and dark neon-arcade base styles
- [x] Added routing skeleton (`App.jsx`), `TempLayout`, placeholder pages, temporary `/theme-preview`, `client/src/services/api.js`, and `client/.env.example`
- [x] Verified `npm run build`, local dev server, `node_modules` ignored, and `package-lock.json` tracked
- [x] Updated `README.md` (how to run client) and `PROGRESS.md` (no 18 features ticked)
- [x] Push Day 2 commits to `origin/main` (`57c34ae`)
- [x] Style update: black theme (`#000000`) with subtle grid, floating text nav, fixed floating elements, and config-driven `FloatingObjects` layer (`docs/DESIGN_DIRECTION.md` updated)
- [x] Background objects roaming update: full-screen `"bounce"` & `"thrown"` motion via single `requestAnimationFrame` loop (`floatingObjects.config.js`, `FloatingObjects.jsx`, `docs/DESIGN_DIRECTION.md`)

---

## Day 3 Completion Checklist

- [x] Verified Node (`v26.13.1`), npm (`11.20.0`), and `server/.env` presence (`Test-Path`)
- [x] Initialised `server/package.json` with `"type": "module"` and installed `express` (`5.3.0`), `mongoose` (`9.13.2`), `dotenv` (`18.0.10`), `cors` (`2.8.6`), `helmet` (`8.3.0`)
- [x] Added `server/config/db.js` (`connectDB`, `getDbState`, `sanitizeDbError`), `server/routes/healthRoutes.js` (`GET /api/health`), `server/middleware/errorMiddleware.js` (Express 5-compatible 404 & central error handler), `server/server.js`, and `server/.env.example`
- [x] Verified `node --check` on all server JS files and `git check-ignore server/.env`
- [x] Connected to MongoDB Atlas and verified `GET /api/health` (`db: "connected"`) and `GET /api/does-not-exist` (`404` standard error shape)
- [x] Updated `README.md`, `AGENTS.md`, and `PROGRESS.md` (no 18 features ticked)

---

## Day 4 Completion Checklist

- [x] Verified clean git working tree and `main...origin/main` sync (`git status`, `git fetch`, `git status -sb`)
- [x] Created `docs/DATABASE_DESIGN.md` designing `User`, `World`, `Mission`, `Question`, `UserProgress`, `QuizAttempt`, `Achievement`, `Challenge`, and `Recommendation` schemas, indexes, and per-collection access rules
- [x] Installed `bcryptjs` in `server/` (`0` vulnerabilities)
- [x] Implemented `server/models/User.js` (with `isActive` and explicit `toSafeObject()`), `server/controllers/authController.js` (`SALT_ROUNDS = 12`, strict `VALIDATION_ERROR`, `EMAIL_TAKEN`/`USERNAME_TAKEN`, timing-safe login, `ACCOUNT_DISABLED`), `server/routes/authRoutes.js`, and mounted `/api/auth` in `server/server.js` (no JWT/tokens, safe user response only)
- [x] Re-verified `node --check` on modified server files and live Day 4 auth checks (`201`, `200`, `409`, `400`, `401`, `403`, `404`) against MongoDB Atlas

---

## Day 5 Completion Checklist

- [x] Created `docs/ACCESS_CONTROL.md` and added Section 6 (Access Control) to `AGENTS.md`
- [x] Installed `jsonwebtoken` (`^9.0.3`) in `server/`, added `server/config/jwt.js` (`JWT_SECRET` >= 32 chars, `JWT_EXPIRES_IN` default `2h`), and updated `server/.env.example`
- [x] Implemented HS256 JWT login (`sub` only), `authenticate` middleware (DB lookup + strict `isActive === false` -> `403 ACCOUNT_DISABLED`), `requireRole`, router-level deny-by-default, `GET /api/auth/me`, and temporary `GET /api/admin/ping`
- [x] Verified all Part A server checks (`1`â€“`9b`) against MongoDB Atlas including Atlas `role="admin"` (`200`) and `isActive=false` (`403 ACCOUNT_DISABLED` on both `/api/auth/me` with existing token and login)
- [x] Implemented client `AuthContext` (`questify_token` only), `api.js` Bearer + `401`/`ACCOUNT_DISABLED` interceptors, `ProtectedRoute`, `AdminRoute`, `PublicOnlyRoute`, dev-only `/theme-preview`, and auth-aware `TempLayout` nav (no forms)
- [x] Updated `README.md`, `AGENTS.md`, `docs/ACCESS_CONTROL.md`, and `PROGRESS.md` (18-feature checklist kept unticked until forms are built and wired)

---

## Day 6 Completion Checklist

- [x] Built accessible shared form components (`GameInput`, `GameButton`, `FormMessage`) in `client/src/components/`
- [x] Built Login (`/login`) and Register (`/register`) UI with exact server validation rules (`authValidation.js`), CSS-only password strength meter, cosmetic emblem picker, and Day 7 placeholders (no API calls)
- [x] Replaced temporary nav with floating-text `Navbar.jsx` Game HUD (`XP_PER_LEVEL = 100` display-only, responsive keyboard mobile menu)
- [x] Built Hero HQ (`/dashboard`) UI with real `AuthContext` hero header, `Sample Data`-tagged placeholder cards (`dashboardPlaceholder.js`), and loading/empty/error states
- [x] Verified `npm --prefix client run lint` and `npm --prefix client run build` pass (`372ms`)
- [x] Updated `README.md`, `docs/DESIGN_DIRECTION.md`, and `PROGRESS.md` (18-feature checklist kept unticked)

---

## Day 7 Completion Checklist

- [x] Verified `api.js` `VITE_API_URL` / dev fallback (`http://localhost:5000/api`) and server email normalization in `server/controllers/authController.js`
- [x] Wired `authService.js` (`login`, `register` with client email trim/lowercase, password untouched), `Login.jsx`, and `Register.jsx` (auto-login on register)
- [x] Aligned specific auth error mapping (`authError.js`, `authValidation.js`), loading/double-submit guards, and accessible focus on error
- [x] Fixed `PublicOnlyRoute.jsx` safe return-path redirect (`getSafeRedirectPath`) and verified `questify_session_ended` banner on expired/disabled sessions
- [x] Verified `npm --prefix client run lint`, `npm --prefix client run build`, manual browser auth/reliability tests (1â€“17), and `S1`â€“`S3` (`400`) security checks
- [x] Updated `README.md`, `docs/ACCESS_CONTROL.md`, and `PROGRESS.md` (ticked features 1 and 2 only)
- [x] Created Mongoose schemas: LearningPath.js, World.js, Mission.js, UserProgress.js
- [x] Updated docs/DATABASE_DESIGN.md with new collections, fields, indexes, and ER diagram

---

## Day 9 Completion Checklist

- [x] Created `server/data/curriculum.json` with 1 LearningPath, 5 Worlds, and 32 Missions (27 quests + 5 bosses)
- [x] Created `server/scripts/seedCurriculum.js` with idempotent upsert operations, `--dry-run` flag, and `seed:curriculum` / `test` scripts in `server/package.json`
- [x] Implemented pure `computeUnlockState` in `server/utils/unlock.js` and `node:test` suite in `server/utils/unlock.test.js` (`7/7` passing)
- [x] Implemented `GET /api/worlds` (`server/controllers/worldController.js`, `server/routes/worldRoutes.js`) and `GET /api/missions/:id` (`server/controllers/missionController.js`, `server/routes/missionRoutes.js`)
- [x] Mounted `worldRoutes` and `missionRoutes` in `server/server.js` with router-level `authenticate` (`403 QUEST_LOCKED`, `400 VALIDATION_ERROR`, `404 NOT_FOUND`)
- [x] Updated `README.md` and `docs/ACCESS_CONTROL.md` for Day 9 APIs and access control
- [x] Created `server/scripts/smoke-day9.ps1` and verified all 10/10 smoke checks pass against live server
