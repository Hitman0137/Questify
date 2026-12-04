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
- **JWT Env Variables:** `JWT_SECRET` (required, minimum 32 characters), `JWT_EXPIRES_IN` (optional, defaults to `2h`)
- **Auth Header:** Send `Authorization: Bearer <token>` on protected `/api/*` requests

### Current Auth & Protected Endpoints

- `GET /api/health` — Public server and MongoDB status
- `POST /api/auth/register` — Public user registration (`role: "user"`, no token)
- `POST /api/auth/login` — Public login returning `{ token, user }` (HS256 JWT, `sub` only)
- `GET /api/auth/me` — Protected (`authenticate`); returns the active DB user
- `GET /api/admin/ping` — Protected (`authenticate` + `requireRole("admin")`); temporary Day 5 guard check (to be removed on Day 27)

## Status

- **Current Phase:** Day 6 Complete — Login (`/login`), Register (`/register`), Game HUD Navbar (`Navbar.jsx`), and Hero HQ Dashboard UI (`/dashboard`, with `Sample Data` placeholders)
- **Application Code:** Shared form components (`GameInput`, `GameButton`, `FormMessage`), Login/Register UI (wired to API on Day 7), Game HUD Navbar, Hero HQ UI (`client/src/data/dashboardPlaceholder.js`), and `AuthContext` + route guards in `client/`; Express JWT auth & deny-by-default `/api` protection in `server/`
- **Repository:** https://github.com/Hitman0137/Questify
