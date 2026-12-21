# Questify Deployment Guide

Deploy services in this order so each upstream URL and origin is ready when configuring the next service.

## Prerequisites
- **MongoDB Atlas** cluster with database user credentials and network access configured for Render.
- Generate two distinct random 64-character hex secrets for `JWT_SECRET` and `AI_INTERNAL_TOKEN`.

---

## 1. AI Service (`ai-service/`) — Render (Python Web Service)
- **Root Directory:** `ai-service`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health` (`GET https://<ai-service>.onrender.com/health`)
- **Environment Variables:**
  - `AI_ENV=production`
  - `AI_INTERNAL_TOKEN=<random-64-char-hex-secret>` (required, min 32 chars, no placeholder text)
  - `AI_PROVIDER=gemini`
  - `AI_API_KEY=<your-gemini-api-key>`
  - `AI_MODEL=gemini-3.5-flash-lite`
  - `AI_LLM_TIMEOUT_SECONDS=20`
  - `AI_LLM_MAX_OUTPUT_TOKENS=800`
  - `AI_ADAPTIVE_MODEL_PATH` (optional; defaults to `app/services/ml/adaptive_model.json`)

---

## 2. Backend API (`server/`) — Render (Node.js Web Service)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health` (`GET https://<server>.onrender.com/api/health`)
- **Environment Variables:**
  - `NODE_ENV=production`
  - `MONGODB_URI=<mongodb-atlas-connection-string>` (required)
  - `JWT_SECRET=<random-64-char-hex-secret>` (required, min 32 chars)
  - `JWT_EXPIRES_IN=2h`
  - `CLIENT_URL=https://<your-app>.vercel.app` (required in production; exact origin, no trailing slash)
  - `AI_SERVICE_URL=https://<ai-service>.onrender.com`
  - `AI_INTERNAL_TOKEN=<same-secret-as-ai-service>`
  - `AI_SERVICE_TIMEOUT_MS=5000`
- **One-Time Database Seed (run from `server/` after first deploy):**
  - `npm run seed:curriculum`
  - `npm run seed:quizzes`

---

## 3. Frontend (`client/`) — Vercel (React + Vite SPA)
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** Configured via `client/vercel.json` (`/(.*) -> /index.html`) so refreshing any route works without 404.
- **Health Check URL:** `GET https://<your-app>.vercel.app/`
- **Environment Variables:**
  - `VITE_API_URL=https://<server>.onrender.com/api`

---

## Final Verification
1. After Vercel deploys, confirm `CLIENT_URL` on the Render `server` service matches the exact Vercel `https://...` origin (no trailing slash) and redeploy `server` if updated.
2. Verify `GET https://<ai-service>.onrender.com/health` returns `{"status":"ok",...}`.
3. Verify `GET https://<server>.onrender.com/api/health` returns `"db":"connected"`.
4. Open `https://<your-app>.vercel.app/`, register/login, and refresh `/learning-path` and `/profile` to confirm SPA rewrites and CORS work end-to-end.
