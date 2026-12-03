# Questify — Functional & Non-Functional Requirements

## 1. Overview

**Questify** is an AI-powered, gamified JavaScript learning platform built with React + Vite, Node.js/Express, MongoDB Atlas, Socket.IO, and a dedicated Python FastAPI AI/ML service (`ai-service`).

> **Naming convention:** Database models and API routes use clean, domain-standard terminology (`User`, `Mission`, `Question`, `QuizAttempt`, `UserProgress`, `/api/missions`). The UI presents these using cyber-RPG / arcade game terminology (`Hero HQ`, `World Map`, `Quest`, `Quest Arena`, `Boss Battle`, `Trophies`, `Arena Rankings`, `AI Guide`).

---

## 2. Functional Requirements

| ID | Feature | Requirement Description |
| --- | --- | --- |
| **FR-01** | User Registration & Login | Users must be able to register a new account (username/display name, email, password) and log in with email and password, receiving clear validation errors for invalid or duplicate inputs. |
| **FR-02** | JWT Auth & Protected Dashboard | Authentication must issue signed JSON Web Tokens (JWT). Protected routes (such as the dashboard, missions, quizzes, and AI assistant) must reject unauthenticated requests and redirect unauthenticated UI visitors to Login. |
| **FR-03** | JavaScript Learning Path (Worlds) | The platform must display an ordered JavaScript learning path (*World Map*) organized by **Worlds** (5 Worlds covering beginner to advanced JS), showing all Quests, World Boss nodes, the Final Boss Project, unlock status (`locked`, `unlocked`, `completed`), XP rewards, and overall completion progress. |
| **FR-04** | Full JavaScript Curriculum (World 1 Baseline) | The curriculum must cover the full JavaScript language across 5 Worlds and 27 sequential Quests stored as data-driven JSON seed records. **World 1 (6 Quests)** is the fully playable MVP baseline (complete lessons, practical exercises, and 6-question tagged quizzes); Worlds 2–5 (Quests 7–27) are seeded as structured outlines ready for incremental content expansion with zero code changes. |
| **FR-05** | Interactive Lessons & Quizzes | Each playable Quest must provide readable lesson sections, an interactive practical exercise check, and a timed/gamified quiz (*Boss Battle*) supporting multiple-choice and code-output questions tagged by `topicTag` and `difficulty` (`easy`, `medium`, `hard`). |
| **FR-06** | Sequential Completion & Server-Side Unlocking | Only Quest 1 starts unlocked for new users. Progression across Quests, World Bosses, Worlds, and the Final Boss Project must be **strictly sequential with no skipping**, enforced **server-side** by Express (`UserProgress` validation returning `403` for locked access). The React UI only displays locked/unlocked states. |
| **FR-07** | XP, Levels & Achievements | Users earn XP for completing lessons, exercises, quizzes, and peer challenges. Accumulating XP increases the user's level according to a deterministic level curve, tracks daily streaks, and unlocks rule-based achievements (*Trophies*). |
| **FR-08** | AI Learning Assistant | Users must have access to an interactive AI assistant (*AI Guide*) accessible both as a dedicated page and contextually from missions/quizzes to ask JavaScript questions. |
| **FR-09** | AI Explanations & Hints | The AI assistant (backed by FastAPI + LLM API) must provide clear concept explanations with JS code examples, progressive hints during exercises/quizzes without immediately spoiling answers, and targeted mistake analysis for incorrect quiz answers. |
| **FR-10** | Adaptive Difficulty | The system must analyze a user's `QuizAttempts` history (accuracy by difficulty and topic) via the FastAPI AI/ML service to dynamically adjust question difficulty (`easy`, `medium`, `hard`) during practice/quiz sessions. |
| **FR-11** | Personalized Recommendations | Based on weak topics (low accuracy or repeated mistakes) and completed missions, the platform must recommend next-step actions (e.g., review a specific topic, retry a weak concept, or advance to the next unlocked mission). |
| **FR-12** | Progress Analytics Dashboard | The authenticated dashboard (*Hero HQ*) must display current level, XP progress bar, current streak, mission completion summary, topic-level accuracy/weaknesses, unlocked trophies, and personalized AI recommendations. |
| **FR-13** | Real-Time Peer Challenge Rooms | Using Socket.IO, authenticated users must be able to create or join real-time peer challenge rooms via room code/matchmaking, answer synchronized JavaScript questions concurrently, see live opponent progress, and receive match XP results. |
| **FR-14** | Live Leaderboard | A live leaderboard (*Arena Rankings*) must rank players by total XP (and optionally level/streak), updating in near real-time as users earn XP from missions or peer challenges. |
| **FR-15** | Admin Mission Management | Admin users (enforced by role-based middleware) must be able to create, update, reorder, and delete missions and quiz questions via protected admin APIs and management UI. |
| **FR-16** | Responsive Interface | The React UI must implement the neon arcade / cyber-RPG visual style cleanly across desktop (`1280px+`), tablet (`768px`), and mobile (`375px`) viewports without horizontal overflow or unreadable text. |
| **FR-17** | Deployment | The frontend (`client`), backend (`server`), MongoDB Atlas database, and Python AI service (`ai-service`) must be deployable to production cloud hosting using environment variables and documented build/start commands. |
| **FR-18** | README & Documentation | The repository must maintain accurate setup instructions, architecture overview, environment variable templates (`.env.example`), API/AI specs, and progress tracking documentation (`README.md`, `PROGRESS.md`, `docs/`). |
| **FR-19** | World Boss Battles | Each World must conclude with a cumulative **World Boss Battle** unlocked after completing all Quests in that World, dynamically built from the `hard` questions of that World's Quests. Defeating the World Boss unlocks the next World and awards bonus XP and a World Trophy. |
| **FR-20** | Final Boss Project | After completing all Quests and all 5 World Bosses, the **Final Boss Project** unlocks, offering guided JavaScript capstone project options (baseline: interactive requirements & acceptance checklist) that award capstone XP and a Grandmaster Trophy upon completion. |

---

## 3. Non-Functional Requirements

### 3.1 Security
- **Password Hashing:** Passwords must be hashed with `bcrypt` (minimum 10 salt rounds) before persistence; plaintext passwords are never stored or returned in API responses.
- **JWT Authentication:** Stateless JWTs signed with a strong secret stored in `.env`, with explicit expiration and `Authorization: Bearer <token>` verification middleware.
- **Input Validation & Sanitization:** All incoming request bodies, params, and query inputs must be validated (e.g., schema validation on Express and Pydantic on FastAPI) to prevent malformed payloads and NoSQL injection.
- **Authorization:** Role checks must restrict admin mission management endpoints to `admin` users; regular users can only modify their own progress and attempts, and sequential Quest/World/Boss unlock rules must be enforced server-side.
- **Secrets Management:** All API keys (MongoDB URI, JWT secret, LLM API key, internal service token) must reside strictly in gitignored `.env` files, never in source code or committed docs.

### 3.2 Responsiveness & Usability
- **Viewport Support:** Core workflows (auth, dashboard, learning path, mission detail, quiz battle, AI guide, challenge room) must be usable on desktop, tablet, and mobile screens.
- **UI States:** Every async view must implement explicit `loading`, `empty`, and `error` states.
- **Readability vs. Game Feel:** Cyber-RPG aesthetics (dark backgrounds, neon accents, HUD bars) must preserve accessible text contrast and clean code-block legibility for JavaScript lessons.

### 3.3 Error Handling & Reliability
- **Structured API Errors:** Express and FastAPI endpoints must return consistent JSON error shapes (`{ message, code/details }`) with appropriate HTTP status codes (`400`, `401`, `403`, `404`, `500`, `503`).
- **Graceful AI Degradation:** If the Python `ai-service` or external LLM API times out or fails, Express and the UI must return a friendly fallback message/rule-based response without crashing core mission or quiz functionality.
- **Service Separation:** Python `ai-service` handles AI/ML logic only; Node/Express owns auth, database persistence, XP/level calculations, and Socket.IO state.

---

## 4. Out of Scope (v1 / 30-Day Roadmap)

The following items are explicitly **out of scope** for the 30-day build:
- **Additional Programming Languages:** Courses for Python, TypeScript, HTML/CSS, or frameworks like React/Node (curriculum is JavaScript fundamentals only).
- **Full Arbitrary Code Execution Sandbox:** Running untrusted multi-file Node processes or heavy Docker container sandboxes per user submission.
- **Third-Party OAuth / SSO:** Google, GitHub, or Discord OAuth login flows (email + password JWT auth only for v1).
- **Monetization & Payments:** Subscriptions, in-app purchases, or payment gateway integrations.
- **Native Mobile Apps:** Dedicated iOS or Android native binaries (responsive web app only).
- **Voice/Video Chat in Challenge Rooms:** Real-time audio/video streaming during peer battles.
