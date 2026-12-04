# AGENTS.md — Questify Development Rules

These rules govern all work on **Questify** across every day of the 30-day roadmap.

## 1. Tech Stack & Folder Conventions

- **Frontend (`client/`):** React + Vite (`client/src/{components,pages,layouts,context,services,hooks}`).
- **Backend (`server/`):** Node.js + Express + MongoDB Atlas + Socket.IO (`server/{config,controllers,middleware,models,routes,sockets,utils}`).
- **AI/ML Service (`ai-service/`):** Python + FastAPI (`ai-service/app/{routes,models,services}` and `ai-service/ml/`).
- **Documentation (`docs/`):** Requirements, AI feature specs, mission plans, wireframes, and design direction/tokens.
- **Service boundary:** The Python `ai-service` handles AI/ML only. Node/Express handles auth, REST APIs, XP, levels, progress, and calls the FastAPI service.
- **UI vs. Backend naming:** Game-themed wording (`World Map`, `Quest`, `Quest Arena`, `Boss Battle`, `Hero HQ`, `Trophies`, `Arena Rankings`, `AI Guide`) applies to the UI layer only; keep database models and API routes clean and domain-standard.
- **Backend conventions (`server/`):** Use ES Modules (`"type": "module"`, `import`/`export` syntax) and Express 5-compatible middleware (e.g., `app.use` for 404 handling without wildcard path patterns).
- **Standard API error shape:** All Express error responses must use `{ "success": false, "error": { "code": "SOME_CODE", "message": "..." } }` (e.g., `NOT_FOUND`, `VALIDATION_ERROR`, `INTERNAL_ERROR`) and never leak stack traces.
- **Build order:** Build a working baseline of every core feature first, then improve intelligence and visual polish.

## 2. Scope & Editing Discipline

- Keep changes limited to the current day's task.
- No unrelated refactors.
- Stay inside this project folder (`Questify/`).
- Never delete, move, or overwrite files without asking the user first.
- Do not guess when requirements or choices are unclear — ask the user first.
- Update `PROGRESS.md` only for work actually completed.

## 3. Terminal & PowerShell Rules

- Use **PowerShell** for all terminal work on Windows.
- Before running **ANY** command: show the exact command, explain why it is needed, and **WAIT** for user approval. Run **one command at a time**.

## 4. Secrets & Sensitive Files

- Secrets belong **only** in gitignored `.env` files (use `.env.example` with placeholders for documentation).
- **NEVER** open, read, print, or copy `mcp_config.json` or any file that may contain API keys (such as the Stitch API key).
- Never put secrets in any committed file, code, log, or chat message.
- Never log `MONGODB_URI`, database passwords, or any part of connection strings; sanitise connection errors before logging.

## 5. Git & GitHub Rules

- Never commit without explicit user approval.
- Before each commit, show the user:
  1. `git status`
  2. `git diff --stat`
  3. The exact list of files to be committed
  4. The proposed commit message
  Then wait for the user to reply `"approved"` or provide corrections. If corrections are requested, make them, show the result again, and wait again.
- Stage specific files only — **never** run blind `git add .`.
- Always verify that no secrets, `.env` files, or `node_modules` are staged.
- Never push without explicit user approval.
- Never use `--force` (`git push --force`, etc.).
- If a push or pull is rejected or has conflicts, **STOP** and report immediately.

## 6. Access Control

- **Deny by default:** Mount public routes first; protect all remaining `/api` routes at the router level with `authenticate`.
- **Database-backed auth:** `authenticate` must load the user from MongoDB on every request (`sub` only in JWT, HS256) and enforce `user.isActive === false` (`403 ACCOUNT_DISABLED`).
- **Role & ownership:** Use `requireRole(...)` after `authenticate`; never accept `role`, `xp`, `level`, or unlock state from the client; return `404` for other users' private resources.
- **Token & response conventions:** Use `bcryptjs` for password hashing, `Authorization: Bearer <token>` (no cookies), `JWT_EXPIRES_IN` (`2h`, no refresh tokens), and `{ "success": true, "data": {...} }` for success responses. Rate limiting is deferred to Day 28.
- **Client storage:** Store only the JWT in `localStorage` (`questify_token`), never user or role objects; frontend guards are UX only.
