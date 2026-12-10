# Questify — Design Direction (DRAFT — Pending Approval)

> **Status:** `DRAFT` — Subject to user review and approval.

---

## 1. Core Identity: Entertainment Game First

Questify must feel like a **neon arcade / cyber-RPG game**, not a standard SaaS dashboard or textbook website. Every screen should evoke the energy of stepping into an arcade quest hub while keeping JavaScript lessons, code snippets, and quiz prompts crisp and effortless to read.

---

## 2. Visual Style Direction

- **Theme:** Neon Arcade / Cyber-RPG
- **Backdrop:** Pure black (`#000000`) canvas with a subtle `32px` neutral grid (`rgba(148, 163, 184, 0.08)`), with **no frames, outlines, or borders** around the page or main container.
- **Layout:** Navigation is floating pixel text only (no top bar, no background fill, no border line); page elements float directly on the black grid at **fixed positions** with their own glow, border, or shadow; only background objects move.
- **Floating Objects Layer:** Full-viewport fixed background layer (`z-10`, behind content `z-20` and nav `z-30`) driven by `floatingObjects.config.js` (`id`, `type`, `mode`, `size`, `minSpeed`, `maxSpeed`, `spin`, `opacity`, `interactive`, `action`). Uses **one `requestAnimationFrame` loop** with clamped delta time, `transform: translate3d(...) rotate(...)` updates via refs (no per-frame React state), `document.hidden` pause/resume, `window.resize` bounds handling, and `prefers-reduced-motion` static fallback. Supports two motion modes: `"bounce"` (bounces off viewport edges) and `"thrown"` (flies in from outside a random edge with a slight arc, exits, waits briefly, and re-throws from another edge). `pointer-events: none` while `interactive: false`. Later, these objects become mini-game triggers (**later polish, not baseline**). **Any XP or reward earned from a mini-game must be validated on the SERVER, never trusted from the client.**
- **Accents:** High-contrast electric cyan, neon magenta/purple, arcade emerald (success/XP), amber gold (trophies/streaks), and crimson pulse (HP damage / errors / Boss Battle timer pressure).
- **Buttons & Controls:** Chunky tactile arcade buttons with bold borders, subtle outer neon glow on hover/active, and crisp press states (`translateY(1-2px)`).
- **Typography:**
  - **Headings / HUD / Badges:** Game-style geometric/display font (sharp arcade energy for Quest titles, Level badges, and Boss Battle banners).
  - **Body & Lessons:** Clean, highly legible sans-serif font (`Inter`) with generous line height.
  - **JavaScript Code:** High-contrast monospace font in styled terminal/holo-deck code panels.

---

## 3. UI Wording Mapping (UI Layer Only)

> **Important:** These game-themed names apply **only to the React UI labels, headings, and copy**. Database models (`User`, `Mission`, `Question`, `QuizAttempt`, `UserProgress`) and API routes (`/api/missions`, `/api/quizzes`, `/api/progress`, `/api/ai`, `/api/leaderboard`) remain clean and domain-standard.

| Standard Concept | Questify UI Game Term |
| --- | --- |
| Learning Path | **World Map** |
| Mission | **Quest** |
| Mission Detail | **Quest Arena** |
| Quiz | **Boss Battle** |
| Dashboard | **Hero HQ** |
| Achievements | **Trophies** |
| Leaderboard | **Arena Rankings** |
| AI Assistant | **AI Guide** (cyber-mentor character) |

---

## 4. Game-Feel Mechanics & Rules

1. **Persistent Player HUD:** Navbar displays Hero Level badge, live XP bar, and active daily streak flame so progression is always visible.
2. **XP Bars & Level-Up Moments:** Completing a Quest or Boss Battle animates XP filling the bar and triggers a celebratory Level-Up / Trophy-Unlocked banner when thresholds are crossed.
3. **Streaks:** Consecutive days of activity increment the streak counter with a glowing badge in Hero HQ and Navbar.
4. **Boss Battle Tension:** Quizzes feature:
   - **Boss HP Bar** (decreases as the player answers correctly)
   - **Hero Shield / Hearts or Streak Combo** (reflects consecutive correct answers)
   - **Battle Timer** (adds arcade urgency without hiding the question)
5. **Celebratory Feedback:** Correct quiz answers trigger instant arcade hit feedback (`+XP`, combo badge, glow flash); wrong answers trigger constructive feedback + an optional *"Ask AI Guide why"* button.
6. **Clarity Protection Rule:** The game layer **never hides or obscures learning content**. Code blocks, lesson explanations, and quiz choices must always maintain high contrast, clean padding, and zero visual clutter over text.

---

## 5. Implementation Scope: Baseline vs. Later Polish

To ship all 18 features on schedule, build core functionality first using clean CSS before adding heavy animation polish.

### Baseline Effects (CSS Only — Build with Core Features)
- Dark background layers and 1px neon-tinted card borders (`box-shadow` subtle glow)
- CSS hover/focus transitions on chunky game buttons (`transform`, `box-shadow`)
- CSS width transitions on XP bars, Quest progress bars, and Boss HP bars
- Static SVG / icon badges for Trophies, Locks, and AI Guide avatar
- CSS pulse or color shift for Boss Battle timer low-time warning and active Quest node

### Later Polish (Add After Core 18 Features Work — Days 25+)
- Level-up celebratory modal / particle burst / confetti effect
- Animated World Map SVG path connectors between Quest nodes
- Floating `+XP` pop-up numbers and Boss hit shake micro-animations
- Animated cyber-grid / ambient glow background shaders
- Sound effect toggles (optional arcade chimes for correct answers / level-ups)

---

## 6. Day 6 UI Decisions (Navbar, Forms & Hero HQ)

- **Game HUD Navbar (`client/src/layouts/Navbar.jsx`):** Remains floating text with no bar, background, border, or shadow. Displays `QUESTIFY`, links (`Hero HQ`, `World Map`, `Quest Arena`, `AI Guide`), display-only HUD (`username`, `LV`, `XP_PER_LEVEL = 100` progress indicator, streak flame), and `Logout` for authenticated users (`QUESTIFY`, `Login`, `Register` when logged out; `Theme Preview` in dev only). Collapses to a keyboard-accessible floating `Menu` button on small screens and closes automatically on route change.
- **Accessible Controlled Forms (`GameInput`, `GameButton`, `FormMessage`):** Plain React + Tailwind CSS with real `<label>` elements, `aria-describedby` hints/errors, `autoComplete` attributes, keyboard-accessible password visibility toggles, and `LOGIN_ERROR_MESSAGES` / exact server validation rules mirrored in `client/src/utils/authValidation.js`.
- **Cosmetic Emblem Picker (`Register.jsx`):** 6 CSS/SVG hero emblems stored in local component state only (not persisted or sent to the API).
- **Hero HQ (`HeroHQ.jsx`):** Floating cards directly on the black grid canvas; real `AuthContext` user header paired with `Sample Data`-tagged placeholder cards in `client/src/data/dashboardPlaceholder.js` plus designed loading, empty, and error states.

---

## 7. Day 10 UI Decisions (World Map)

- **World Map (`WorldMap.jsx` & `WorldMapView.jsx`):** Implemented at `/learning-path` (plus dev-only `/dev/world-map-demo` under `import.meta.env.DEV`). Renders the 5 Worlds in order with `"x of y quests completed"` headers, a responsive winding quest grid (1 column at `360px` with no horizontal overflow), each World's Boss Battle node, and the Final Boss Project capstone node at the end (`"Coming later"` when unlocked, non-clickable).
- **Node States:**
  - **Locked:** Dimmed surface, lock icon, `aria-disabled="true"` button (never navigates), and inline `"Complete the previous quest to unlock this one"` message on click.
  - **Unlocked:** Electric cyan neon glow, `"YOU ARE HERE"` badge on the current quest (scrolled into view on load, instant under `prefers-reduced-motion`), links to `/missions/:id`.
  - **Completed:** Emerald border/glow and check mark icon, links to `/missions/:id` for replay.
  - **Boss Battle:** Distinct magenta/crimson border and crown icon to separate world bosses from standard quests.

---

## 8. Day 11 UI Decisions (Mission Detail / Quest Arena)

- **Mission Detail (`QuestArena.jsx` & `MissionDetailView.jsx`):** Implemented at `/missions/:id` (plus dev-only `/dev/mission-demo` under `import.meta.env.DEV`). Displays world context, `Boss Battle` and `Completed` / `Unlocked` badges, XP reward, required score, topic tags, description, `lessonSections` (rendering `"Lesson coming soon"` when body is `"OUTLINE"`), `exercise` with horizontally scrollable read-only `<pre><code>` and a `Show hint` toggle, and a disabled `Start quiz (Coming soon)` button.
- **Error & Gate States:** `403 QUEST_LOCKED` renders a themed `"Quest locked"` screen with zero mission content and a `Back to World Map` link; `404` / `400` render friendly notices with a `Back to World Map` link; network/unknown errors display a cause-based message with `Retry`.

---

## 9. Day 13 UI Decisions (Boss Battle Quiz & Result View)

- **Quiz Flow (`QuizPage.jsx` & `QuizResultView.jsx`):** Implemented at `/missions/:id/quiz` (plus dev-only `/dev/quiz-demo` under `import.meta.env.DEV`), linked from `MissionDetailView`'s enabled `Start quiz` button. Renders one question per screen with a progress bar (`Question X of Y`), real `<input type="radio">` options inside `<fieldset>`/`<legend>` with `44px` touch targets, keyboard arrow/Tab navigation, and React-state-only answers.
- **Result & Review:** Displays server-returned `score`, `percent`, `requiredScore`, pass/fail status, per-question review with `explanation` only for incorrect or unanswered items, and `Retry quiz` / `Back to Quest` / `Back to World Map` actions. Handles `403 QUEST_LOCKED`, `404 QUIZ_NOT_AVAILABLE` (`"Quiz coming soon for this quest"`), `404`/`400`, and network errors with `aria-live` status updates.

---

## 10. Day 14 UI Decisions (Quest Completion, XP & Unlocking)

- **Completion & Unlock Feedback (`QuizResultView.jsx` & `QuizPage.jsx`):** On a passing result, `QuizResultView` renders `"Quest complete!"` with `+{xpAwarded} XP` on first completion (or `"Already completed, no extra XP"` on replay) and a `"Continue to Next Quest"` link when `completion.nextMission` is returned by the server. When `xpAwarded > 0`, `QuizPage` refreshes `AuthContext` via `refreshUser()` (`/api/auth/me`) so the Navbar HUD XP updates immediately.
- **Replay Notice Modal (`ReplayNoticeModal.jsx`):** When `/start` returns `alreadyCompleted: true`, `QuizPage` shows an accessible `role="dialog"` `"Replay mode"` modal (focus-trapped, `Escape` returns to the quest page, `"Start quiz anyway"` or `"View my progress"` to `/learning-path`) before rendering any question.
