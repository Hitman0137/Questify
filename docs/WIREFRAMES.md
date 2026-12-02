# Questify — Page Wireframes (DRAFT — Pending Approval)

> **Status:** `DRAFT` — Subject to user review and approval.
>
> All six core pages follow `docs/DESIGN_DIRECTION.md` (neon arcade / cyber-RPG aesthetic) and use the UI game wording (`Hero HQ`, `World Map`, `Quest`, `Quest Arena`, `Boss Battle`, `Trophies`, `Arena Rankings`, `AI Guide`) while keeping routes and API endpoints clean and domain-standard.

---

## Shared Component: Game HUD Navbar

- **Displayed on:** Authenticated pages (`Hero HQ`, `World Map`, `Quest Arena`, `AI Guide`, plus future `Arena Rankings` / `Admin` views). Public pages (`Login`, `Register`) show a minimal arcade brand header only.
- **Desktop Layout:**
```text
+------------------------------------------------------------------------------------+
| [Q] QUESTIFY  |  Hero HQ   World Map   AI Guide   Arena Rankings | [LV 4 | XP Bar] |
|               |                                                  | [🔥 5d] [Avatar]|
+------------------------------------------------------------------------------------+
```
- **Mobile Layout (`< 768px`):** Brand logo + compact `[LV 4 | XP]` pill + hamburger menu toggle opening a neon slide-down drawer.
- **Components:** Brand badge, active nav links with neon underline, Hero Level & XP mini-progress bar, Streak Flame indicator, User Avatar dropdown (`Profile`, `Admin` if admin, `Logout`).
- **Data Shown:** `user.username`, `user.level`, `user.xp`, `xpToNextLevel`, `user.streakDays`, `user.role`.

---

## 1. Login Page

- **Route:** `/login`
- **Purpose:** Authenticate an existing player and issue a JWT to enter Hero HQ.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------+
|                        [Q] QUESTIFY                              |
|                  NEON ARCADE JAVASCRIPT RPG                      |
|                                                                  |
|            +----------------------------------------+            |
|            |          ENTER THE ARENA               |            |
|            |   Resume your JavaScript Quests        |            |
|            |                                        |            |
|            |  Email                                 |            |
|            |  [ player@questify.dev              ]  |            |
|            |                                        |            |
|            |  Password                              |            |
|            |  [ ••••••••••••             (Show)  ]  |            |
|            |                                        |            |
|            |  [!] Error banner (if invalid creds)   |            |
|            |                                        |            |
|            |  [       LAUNCH INTO HERO HQ       ]   |            |
|            |                                        |            |
|            |  New hero? Create an account ->        |            |
|            +----------------------------------------+            |
+------------------------------------------------------------------+
```
- **Layout Sections:** Centered Arcade Brand Header, Glowing Auth Card, Footer Link to `/register`.
- **Components:** `AuthCard`, `TextInput` (email), `PasswordInput` (with visibility toggle), `InlineErrorAlert`, `ArcadeButton` (submit), `RouterLink`.
- **Data Shown:** Form input values, validation messages, server error message (if any).
- **User Actions:** Enter email/password, toggle password visibility, submit login form, navigate to `/register`.
- **API Call:** `POST /api/auth/login` (returns `{ token, user }`).
- **States:**
  - *Loading:* Submit button disabled with `"CONNECTING..."` pulse indicator.
  - *Empty:* Default blank inputs with helpful placeholders.
  - *Error:* Highlighted neon-crimson inline alert (`"Invalid email or password"` or validation feedback).

---

## 2. Register Page

- **Route:** `/register`
- **Purpose:** Create a new Hero account, initialize Level 1 / Mission 1 unlocked, and enter Hero HQ.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------+
|                        [Q] QUESTIFY                              |
|                  FORGE YOUR CODING HERO                          |
|                                                                  |
|            +----------------------------------------+            |
|            |         CREATE HERO ACCOUNT            |            |
|            |   Start Quest 1: Variables & Types     |            |
|            |                                        |            |
|            |  Hero Name (Username)                  |            |
|            |  [ CyberNova                        ]  |            |
|            |                                        |            |
|            |  Email                                 |            |
|            |  [ nova@questify.dev                ]  |            |
|            |                                        |            |
|            |  Password (min 8 chars)                |            |
|            |  [ ••••••••••••             (Show)  ]  |            |
|            |                                        |            |
|            |  Confirm Password                      |            |
|            |  [ ••••••••••••                     ]  |            |
|            |                                        |            |
|            |  [       START MY QUEST (LVL 1)     ]  |            |
|            |                                        |            |
|            |  Already registered? Enter Arena ->    |            |
|            +----------------------------------------+            |
+------------------------------------------------------------------+
```
- **Layout Sections:** Arcade Brand Header, Glowing Registration Card, Footer Link to `/login`.
- **Components:** `AuthCard`, `TextInput` (username, email), `PasswordInput` (password, confirmPassword), `InlineErrorAlert`, `ArcadeButton`, `RouterLink`.
- **Data Shown:** Form inputs, password mismatch / length validation hints, server conflict errors (e.g., duplicate email).
- **User Actions:** Fill registration fields, submit account creation, navigate to `/login`.
- **API Call:** `POST /api/auth/register` (returns `{ token, user }`).
- **States:**
  - *Loading:* Submit button shows `"FORGING HERO..."` and prevents double submission.
  - *Empty:* Clean form with field requirements (`min 8 chars`).
  - *Error:* Field-level validation errors + top crimson banner for duplicate email/network error.

---

## 3. Dashboard (`Hero HQ`)

- **Route:** `/dashboard` (Protected)
- **Purpose:** Central RPG command center showing player level, XP, streak, weak-topic analytics, Trophies, AI Guide recommendations, and quick launch into the next Quest or Peer Challenge.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------------------------+
| [Shared Game HUD Navbar]                                                           |
+------------------------------------------------------------------------------------+
| HERO HQ — WELCOME BACK, CYBERNOVA                                                  |
| +--------------------------------------+  +--------------------------------------+ |
| | LEVEL 4  |  320 / 500 XP             |  | STREAK: 🔥 5 DAYS   | QUESTS: 2 / 5  | |
| | [==============>-----------] 64%     |  | Accuracy: 78%       | Rank: #12      | |
| +--------------------------------------+  +--------------------------------------+ |
|                                                                                    |
| +--------------------------------------+  +--------------------------------------+ |
| | AI GUIDE RECOMMENDATIONS             |  | WEAK TOPICS RADAR                    | |
| | 1. [REVIEW] Loop Control (40% acc.)  |  | • loop-control       [====---] 40%   | |
| |    -> Practice Arrays & Loops        |  | • strict-equality    [======-] 68%   | |
| | 2. [NEXT QUEST] Quest 3: Functions   |  | • var-let-const      [=======] 92%   | |
| |    [ ENTER QUEST ARENA ]             |  |                                      | |
| +--------------------------------------+  +--------------------------------------+ |
|                                                                                    |
| +--------------------------------------+  +--------------------------------------+ |
| | TROPHIES (ACHIEVEMENTS)              |  | ARENA RANKINGS (LIVE TOP 3)          | |
| | [🏆 First Blood] [⚡ Streak x3]      |  | 1. PixelWizard   1,420 XP            | |
| | [🔒 Boss Slayer] [🔒 JS Master]      |  | 2. ByteKnight    1,180 XP            | |
| |                                      |  | 3. CyberNova       320 XP  (YOU)     | |
| +--------------------------------------+  +--------------------------------------+ |
+------------------------------------------------------------------------------------+
```
- **Layout Sections:** Hero Status Banner (Level/XP/Streak), 2x2 RPG Widget Grid (AI Guide Recommendations, Weak Topics Analytics, Trophies Showcase, Arena Rankings Preview + Quick Actions).
- **Components:** `HeroStatusCard`, `XpProgressBar`, `RecommendationList`, `TopicAccuracyChart`, `TrophyGrid`, `LeaderboardPreviewCard`, `ArcadeButton`.
- **Data Shown:** Current level, XP & threshold, streak days, completed quests count, overall quiz accuracy, per-topic accuracy bars, unlocked/locked trophies, personalized recommendations, top leaderboard rows.
- **User Actions:** Click recommended Quest/topic review, open World Map, jump to AI Guide, view full Arena Rankings.
- **API Calls:** `GET /api/progress/dashboard`, `GET /api/recommendations`, `GET /api/leaderboard?limit=3`.
- **States:**
  - *Loading:* Neon skeleton cards across the 2x2 grid.
  - *Empty (New Hero):* Friendly onboarding banner: *"0 Quests Cleared — Begin Quest 1: Variables & Data Types!"* with zero-state Trophy slots.
  - *Error:* Retryable alert banner per widget (e.g., if AI recommendations fail, Hero stats still render).

---

## 4. Learning Path Listing (`World Map`)

- **Route:** `/learning-path` (Protected)
- **Purpose:** Display the 5-Quest JavaScript progression path as an interactive World Map showing locked, unlocked, and completed Quests.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------------------------+
| [Shared Game HUD Navbar]                                                           |
+------------------------------------------------------------------------------------+
| WORLD MAP — JAVASCRIPT REALM                         Overall Quest Progress: 2 / 5 |
| [=============>---------------------] 40%                                          |
|                                                                                    |
|  (1) [COMPLETED ✓]                   (2) [COMPLETED ✓]                             |
|  +-----------------------------+     +-----------------------------+               |
|  | QUEST 1: Variables & Types  |====>| QUEST 2: Operators & Logic  |====+          |
|  | Reward: 100 XP | Score: 83% |     | Reward: 150 XP | Score: 100%|    |          |
|  | [ REPLAY QUEST ]            |     | [ REPLAY QUEST ]            |    |          |
|  +-----------------------------+     +-----------------------------+    |          |
|                                                                         v          |
|  (4) [LOCKED 🔒]                     (3) [UNLOCKED ⚡ ACTIVE]                      |
|  +-----------------------------+     +-----------------------------+               |
|  | QUEST 4: Arrays & Loops     |<====| QUEST 3: Functions          |<===+          |
|  | Unlock: Clear Quest 3 (60%) |     | Reward: 200 XP | 4 Topics   |               |
|  | Reward: 250 XP              |     | [ ENTER QUEST ARENA -> ]    |               |
|  +-----------------------------+     +-----------------------------+               |
|        |                                                                           |
|        v                                                                           |
|  (5) [LOCKED 🔒]                                                                   |
|  +-----------------------------+                                                   |
|  | QUEST 5: Objects & Closures |                                                   |
|  | Final Boss | Reward: 300 XP |                                                   |
|  +-----------------------------+                                                   |
+------------------------------------------------------------------------------------+
```
- **Layout Sections:** World Map Header & Realm Progress Bar, Connected 5-Quest Node Grid/Trail (vertical stack on mobile, connected trail on desktop).
- **Components:** `RealmProgressHeader`, `QuestNodeCard` (status variants: `completed`, `unlocked`, `locked`), `PathConnector`, `ArcadeButton`.
- **Data Shown:** Quest order (`1–5`), title, short objective, topic count, XP reward, best quiz score (if attempted), lock requirement text.
- **User Actions:** Click unlocked or completed Quest to open `/missions/:id` (Quest Arena); inspect locked Quest requirement tooltip.
- **API Call:** `GET /api/missions` (merged with authenticated user's `UserProgress`).
- **States:**
  - *Loading:* 5 glowing placeholder Quest nodes.
  - *Empty:* Fallback notice if no missions are seeded yet (`"No Quests found in this realm."`).
  - *Error:* Error card with `"Retry Map Load"` button.

---

## 5. Mission Detail (`Quest Arena` & `Boss Battle`)

- **Route:** `/missions/:id` (Protected)
- **Purpose:** Deliver the Quest's lessons, practical exercise, and interactive Boss Battle quiz with HP bars, timer, adaptive difficulty indicator, and AI Guide hint integration.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------------------------+
| [Shared Game HUD Navbar]                                                           |
+------------------------------------------------------------------------------------+
| <- Back to World Map   |  QUEST 3: FUNCTIONS  |  Reward: +200 XP  |  [Ask AI Guide]|
+------------------------------------------------------------------------------------+
| [Tab 1: Briefing & Lessons]   [Tab 2: Practice Exercise]   [Tab 3: BOSS BATTLE ⚔]  |
+------------------------------------------------------------------------------------+
| (When Tab 1 Active)                        | (When Tab 3: BOSS BATTLE Active)      |
| +---------------------------------------+  | +-----------------------------------+ |
| | Topic 2/4: Arrow Functions            |  | | BOSS HP: [========------] 60%     | |
| | Clear, readable JS explanation text   |  | | TIMER: 00:24 | DIFFICULTY: MEDIUM | |
| | +-----------------------------------+ |  | |                                   | |
| | | const double = (n) => n * 2;      | |  | | Q3: Given greet(name = "Player")..| |
| | +-----------------------------------+ |  | | ( ) A. "Hi undefined"             | |
| | [Prev Topic]           [Next Topic ->]|  | | (*) B. "Hi Player"                | |
| +---------------------------------------+  | | ( ) C. "Hi null"                  | |
|                                            | | ( ) D. TypeError                  | |
| (AI Guide Side Drawer - toggleable)        | |                                   | |
| | 🤖 AI Guide: Need a hint on scope?    |  | | [ Need Hint (AI) ] [ ATTACK! -> ] | |
| +---------------------------------------+  | +-----------------------------------+ |
+------------------------------------------------------------------------------------+
```
- **Layout Sections:** Quest Arena Top Bar, Mode Tabs (`Lessons`, `Practical Exercise`, `Boss Battle`), Main Content Stage, Optional Slide-Over `AI Guide` Hint Drawer.
- **Components:** `QuestHeader`, `ArenaModeTabs`, `LessonViewer` (with syntax-styled JS code blocks), `ExercisePad`, `BossBattleArena` (`BossHealthBar`, `BattleTimer`, `DifficultyBadge`, `QuestionCard`, `FeedbackBanner`), `AiHintDrawer`.
- **Data Shown:** Mission title, objective, XP reward, lesson topics & code snippets, exercise prompt, current Boss HP, remaining time, current question difficulty tag, options, instant correct/wrong feedback + XP earned summary on completion.
- **User Actions:** Step through lesson topics, complete practical check, launch Boss Battle, select answers, request AI hint (`mode: "hint"`), review mistake analysis (`mode: "analyze_mistake"`), submit quiz to earn XP and unlock next Quest.
- **API Calls:**
  - `GET /api/missions/:id`
  - `POST /api/quizzes/:missionId/start` (fetches adaptive difficulty questions)
  - `POST /api/quizzes/:missionId/submit` (saves `QuizAttempts`, awards XP, unlocks next mission)
  - `POST /api/ai/assist` (hints & mistake analysis)
- **States:**
  - *Loading:* Arena loading state while fetching mission or starting Boss Battle.
  - *Locked / Empty:* If user navigates directly to a locked mission URL, show a locked gate card redirecting back to World Map.
  - *Error:* Inline error banner preserving current lesson progress if quiz submission or AI hint fails.

---

## 6. AI Assistant (`AI Guide`)

- **Route:** `/ai-assistant` (Protected)
- **Purpose:** Dedicated cyber-mentor chat interface where learners ask JavaScript questions, request examples, or review weak topics from their progress.
- **ASCII Wireframe:**
```text
+------------------------------------------------------------------------------------+
| [Shared Game HUD Navbar]                                                           |
+------------------------------------------------------------------------------------+
| AI GUIDE — CYBER-MENTOR                                                            |
| +-------------------------+  +---------------------------------------------------+ |
| | QUICK STARTERS          |  | CHAT STREAM                                       | |
| | • Explain closures      |  |                                                   | |
| |   with an example       |  | [You]: Explain JavaScript closures with an example| |
| | • Difference between    |  |                                                   | |
| |   let and const?        |  | [🤖 AI Guide]:                                    | |
| | • Why use === vs ==?    |  | A closure lets an inner function remember...      | |
| |                         |  | +-----------------------------------------------+ | |
| | FOCUS ON WEAK TOPICS    |  | | function makeCounter() { ... }                | | |
| | [!] loop-control (40%)  |  | +-----------------------------------------------+ | |
| | [Drill This Topic ->]   |  | Tip: Try writing a multiplier closure next!       | | |
| +-------------------------+  |                                                   | |
|                              | +-----------------------------------------------+ | |
|                              | | Ask AI Guide about JavaScript...     [ SEND ] | | |
|                              | +-----------------------------------------------+ | |
|                              +---------------------------------------------------+ |
+------------------------------------------------------------------------------------+
```
- **Layout Sections:** Left Sidebar (Quick Starter Prompts + Weak Topics Shortcuts; collapses above chat on mobile), Main Chat Stream, Bottom Prompt Composer.
- **Components:** `AiGuideSidebar`, `QuickPromptChips`, `WeakTopicShortcut`, `ChatMessageList`, `CodeSnippetBlock`, `PromptInputBar`.
- **Data Shown:** AI Guide intro message, conversation messages (markdown + formatted JS code blocks), user's weak topics from analytics, fallback notice badge if `source === "fallback"`.
- **User Actions:** Click quick-starter prompt, click weak-topic prompt, type custom JS question, copy code snippet, clear chat session.
- **API Calls:** `POST /api/ai/assist`, `GET /api/recommendations` (for weak topic chips).
- **States:**
  - *Loading:* Animated `"AI Guide is thinking..."` typing bubble while awaiting FastAPI/LLM response.
  - *Empty:* Welcome message from AI Guide + clickable starter chips (including `"Explain JavaScript closures with an example."`).
  - *Error:* Friendly in-chat error bubble with `"Retry last question"` button if network fails.
