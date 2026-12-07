# Questify — Database Design (`MongoDB` + `Mongoose`)

> **Status:** Day 4 Design Document (design only for curriculum/progress/quiz/achievement/challenge/recommendation models; only `User` is implemented in code on Day 4).
> **Database:** MongoDB Atlas (via Mongoose ODM in `server/models/`).
> **Naming Convention:** Database collections, models, and fields use clean, domain-standard terminology (`User`, `World`, `Mission`, `Question`, `UserProgress`, `QuizAttempt`, `Achievement`, `Challenge`, `Recommendation`). In the UI layer, `World` maps to `LearningPath` (`World Map`) and `Mission` maps to `Quest` (alongside `Hero HQ`, `Boss Battle`, `Trophies`, `Arena Rankings`, `AI Guide`). User roles are strictly `"user"` and `"admin"`.

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    USER ||--o| USER_PROGRESS : "has"
    USER ||--o{ QUIZ_ATTEMPT : "submits"
    USER ||--o{ RECOMMENDATION : "receives"
    LEARNING_PATH ||--o{ WORLD : "contains"
    WORLD ||--o{ MISSION : "contains"
    MISSION ||--o{ QUESTION : "has"
    MISSION ||--o{ QUIZ_ATTEMPT : "targeted by"
    MISSION ||--o{ CHALLENGE : "featured in"
    QUESTION ||--o{ QUIZ_ATTEMPT : "answered in"

    USER {
        ObjectId _id PK
        string username UK
        string email UK
        string passwordHash
        string role
        number xp
        number level
        number streak
        date lastActiveDate
        array trophies
        boolean isActive
        date createdAt
        date updatedAt
    }

    LEARNING_PATH {
        ObjectId _id PK
        string name
        string slug UK
        string description
        number order
        array worlds
        boolean isActive
        date createdAt
        date updatedAt
    }

    WORLD {
        ObjectId _id PK
        string name
        string description
        number order
        ObjectId learningPath FK
        ObjectId bossMission FK
        boolean isActive
        date createdAt
        date updatedAt
    }

    MISSION {
        ObjectId _id PK
        ObjectId worldId FK
        number globalOrder UK
        string title
        string description
        string type
        ObjectId world FK
        number order
        string content
        number requiredScore
        number xpReward
        number streakBonus
        array prerequisites
        boolean isBoss
        date createdAt
        date updatedAt
    }

    QUESTION {
        ObjectId _id PK
        ObjectId missionId FK
        string prompt
        string codeSnippet
        array options
        string correctAnswer
        string explanation
        string topicTag
        string difficulty
        string questionType
    }

    USER_PROGRESS {
        ObjectId _id PK
        ObjectId userId FK
        array unlockedMissionIds
        array completedMissions
        array defeatedWorldBosses
        object finalBossProject
        date updatedAt
    }

    QUIZ_ATTEMPT {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId missionId FK
        ObjectId questionId FK
        string topicTag
        string difficulty
        string selectedAnswer
        boolean isCorrect
        number timeTakenSec
        string mode
        date createdAt
    }

    ACHIEVEMENT {
        ObjectId _id PK
        string code UK
        string title
        string description
        string criteriaType
        number criteriaThreshold
        number xpBonus
    }

    CHALLENGE {
        ObjectId _id PK
        string roomCode UK
        ObjectId hostUserId FK
        ObjectId missionId FK
        array participants
        string status
        date startedAt
        date endedAt
    }

    RECOMMENDATION {
        ObjectId _id PK
        ObjectId userId FK
        array weakTopics
        array suggestedMissionIds
        string summary
        string source
        date generatedAt
    }
```

---

## 2. Collection Schemas

### 2.1 `User` (`users` collection — **Implemented on Day 4**)

Stores learner and admin accounts, authentication credentials, and top-level progression summary fields used across Hero HQ and Arena Rankings.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `username` | `String` | Required, unique, trimmed, `minlength: 3`, `maxlength: 30`, `/^[A-Za-z0-9_]+$/` | Display/handle name |
| `email` | `String` | Required, unique, lowercase, trimmed | Used for login |
| `passwordHash` | `String` | Required, `select: false` | `bcrypt` hash (12 salt rounds); never returned in API responses |
| `role` | `String` | Enum `['user', 'admin']`, default `'user'` | Role-based access control (`"user"` for learners, `"admin"` for mission management) |
| `xp` | `Number` | Default `0`, `min: 0` | Total accumulated experience points |
| `level` | `Number` | Default `1`, `min: 1` | Derived deterministically from `xp` |
| `streak` | `Number` | Default `0`, `min: 0` | Consecutive active learning days |
| `lastActiveDate` | `Date` | Default `null` | Used to compute daily streak continuation/reset |
| `trophies` | `[String]` | Default `[]` | Unlocked achievement/trophy identifiers |
| `isActive` | `Boolean` | Default `true` | Account status flag; disabled accounts (`isActive === false`) are blocked at login |
| `createdAt` | `Date` | Mongoose `timestamps: true` | Account creation timestamp |
| `updatedAt` | `Date` | Mongoose `timestamps: true` | Last profile/progress update (not exposed in `toSafeObject()`) |

**Indexes:**
- `{ email: 1 }` (`unique: true`)
- `{ username: 1 }` (`unique: true`)
- `{ xp: -1 }` (for leaderboard / Arena Rankings queries)

**Security Rules:**
- `passwordHash` uses `select: false` and is stripped in safe user serialization (`toSafeObject()`, which returns only `id`, `username`, `email`, `role`, `xp`, `level`, `streak`, `lastActiveDate`, `trophies`, `createdAt`).
- Plaintext passwords are never stored, logged, or returned.

---

### 2.2 `LearningPath` (`learningpaths` collection — **Design Only, Day 8+**)

Represents a learning path (e.g., "JavaScript", "Python AI"). Users can progress through worlds and missions within a path.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `name` | `String` | Required, trimmed | e.g., `"JavaScript"` |
| `slug` | `String` | Required, unique, lowercase, trimmed | URL-friendly identifier, e.g., `"javascript"` |
| `description` | `String` | Required | Learning path summary |
| `order` | `Number` | Default `0` | For sorting learning paths |
| `worlds` | `[ObjectId]` | Ref `'World'`, default `[]` | Array of world IDs in this path |
| `isActive` | `Boolean` | Default `true` | Whether the learning path is active |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ slug: 1 }` (`unique: true`)

---
### 2.2 `World` (`worlds` collection — **Design Only, Day 8+**)

Represents the 5 curriculum Worlds (`Foundations`, `Functions & Data`, `Modern JS`, `Async JS`, `Browser JS`), each concluding with a cumulative World Boss Battle.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `order` | `Number` | Required, unique, `min: 1`, `max: 5` | Strict sequential world order |
| `title` | `String` | Required, trimmed | e.g., `"Foundations"` |
| `gameName` | `String` | Required, trimmed | UI theme name, e.g., `"World 1: Foundations"` |
| `description` | `String` | Required | World theme summary |
| `bossName` | `String` | Required | e.g., `"The Syntax Sentinel"` |
| `bossXpReward` | `Number` | Required, `min: 0` | Bonus XP for defeating the World Boss |
| `bossTrophyId` | `String` | Required | Trophy awarded on World Boss defeat |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ order: 1 }` (`unique: true`)

---

### 2.3 `Mission` (`missions` collection — **Design Only, Day 8+**)

Represents each of the 27 sequential JavaScript Quests across the 5 Worlds. World 1 (Quests 1–6) is seeded with full lesson/exercise content; Worlds 2–5 (Quests 7–27) are seeded as structured outlines ready for incremental expansion.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `world` | `ObjectId` | Ref `'World'`, required | Parent World |
| `learningPath` | `ObjectId` | Ref `'LearningPath'` | Learning path this mission belongs to |
| `globalOrder` | `Number` | Required, unique, `min: 1` | Strict sequential order (`1..27`) |
| `title` | `String` | Required, trimmed | Domain title, e.g., `"Variables & Data Types"` |
| `description` | `String` | Required | Learning objective summary |
| `type` | `String` | Enum `['lesson', 'quiz', 'boss']`, default `'lesson'` | Mission type |
| `content` | `String` | Required | Lesson text or quiz data |
| `requiredScore` | `Number` | Default `60`, `min: 0`, `max: 100` | Minimum percentage score to pass & unlock next quest |
| `xpReward` | `Number` | Required, `min: 0` | XP awarded on first completion |
| `streakBonus` | `Number` | Default `0` | Bonus XP for streak completion |
| `prerequisites` | `[ObjectId]` | Ref `'Mission'`, default `[]` | Array of mission IDs that must be completed first |
| `isBoss` | `Boolean` | Default `false` | Whether this is a world boss mission |
| `isPublished` | `Boolean` | Default `true` | Admin visibility toggle |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ globalOrder: 1 }` (`unique: true`)
- `{ world: 1, globalOrder: 1 }`
- `{ learningPath: 1, globalOrder: 1 }`

---

### 2.4 `Question` (`questions` collection — **Design Only, Day 8+**)

Stores quiz questions linked to a `Mission`, tagged by `topicTag` and `difficulty` for Boss Battles, World Boss hard pools, and adaptive difficulty selection.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Parent Quest |
| `prompt` | `String` | Required | Question text |
| `codeSnippet` | `String` | Default `''` | Optional JS snippet for code-output questions |
| `options` | `[String]` | Required, `validate: length >= 2` | Multiple-choice options |
| `correctAnswer` | `String` | Required | Must match one entry in `options` (never sent to client before submission) |
| `explanation` | `String` | Default `''` | Short explanation shown after answering or used as AI fallback |
| `topicTag` | `String` | Required, lowercase, trimmed | Used by adaptive difficulty & recommendations |
| `difficulty` | `String` | Enum `['easy', 'medium', 'hard']`, required | World Bosses sample dynamically from `'hard'` questions |
| `questionType` | `String` | Enum `['mcq', 'code_output']`, default `'mcq'` | Question format |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ missionId: 1, difficulty: 1 }`
- `{ topicTag: 1, difficulty: 1 }`

---

### 2.5 `UserProgress` (`userprogresses` collection — **Design Only, Day 8+**)

Single source of truth for server-side sequential unlocking (`403 Forbidden` enforcement). One document per user, initialized on registration or first progress lookup with Quest 1 unlocked.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `user` | `ObjectId` | Ref `'User'`, required, unique | 1-to-1 with `User` |
| `mission` | `ObjectId` | Ref `'Mission'`, required | Current mission in progress |
| `status` | `String` | Enum `['locked', 'in_progress', 'completed']`, default `'locked'` | Mission completion status |
| `score` | `Number` | `min: 0`, `max: 100` | Quiz score (for quizzes) |
| `xpEarned` | `Number` | `min: 0`, default `0` | XP earned from this mission |
| `attempts` | `[{ attempt: ObjectId, completedAt: Date }]` | Default `[]` | Array of attempt records |
| `completedAt` | `Date` | — | When the mission was completed |
| `lockedUntil` | `Date` | — | Until when the mission remains locked |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ user: 1 }` (`unique: true`)
- `{ user: 1, mission: 1 }` (compound index for finding user's missions)

---

### 2.6 `QuizAttempt` (`quizattempts` collection — **Design Only, Day 8+**)

Append-only log of answered quiz questions. Directly powers the Python `ai-service` contracts in `docs/AI_FEATURES.md`:
- `POST /ai/adaptive/next-difficulty` (sliding window of recent `{ questionId, topicTag, difficulty, isCorrect, timeTakenSec, createdAt }`)
- `POST /ai/recommendations` (per-`topicTag` accuracy and attempt counts)

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required | Learner who answered |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Quest (or World Boss source mission) |
| `questionId` | `ObjectId` | Ref `'Question'`, required | Answered question |
| `topicTag` | `String` | Required | Denormalized from `Question` for fast aggregation |
| `difficulty` | `String` | Enum `['easy', 'medium', 'hard']`, required | Denormalized from `Question` |
| `selectedAnswer` | `String` | Required | User's submitted option |
| `isCorrect` | `Boolean` | Required | Evaluated server-side |
| `timeTakenSec` | `Number` | Default `0`, `min: 0` | Seconds spent on the question |
| `mode` | `String` | Enum `['quest', 'world_boss', 'adaptive_practice', 'peer_challenge']`, default `'quest'` | Context of the attempt |
| `createdAt` | `Date` | `timestamps: { createdAt: true, updatedAt: false }` | Used for recency weighting |

**Indexes:**
- `{ userId: 1, createdAt: -1 }` (recent attempts sliding window)
- `{ userId: 1, topicTag: 1 }` (weak-topic accuracy aggregation)
- `{ userId: 1, missionId: 1 }`

---

### 2.7 `Achievement` (`achievements` collection — **Design Only, Day 12+**)

Defines trophy/badge rules evaluated by the backend when learners complete quests, build streaks, or defeat World Bosses.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `code` | `String` | Required, unique, uppercase | Stable identifier stored in `User.trophies` (e.g., `'FIRST_QUEST'`) |
| `title` | `String` | Required, trimmed | Display title (e.g., `"First Spark"`) |
| `description` | `String` | Required | Unlock condition summary |
| `criteriaType` | `String` | Enum `['missions_completed', 'streak_days', 'world_boss_defeated', 'xp_total']`, required | Rule category |
| `criteriaThreshold` | `Number` | Required, `min: 1` | Threshold value to unlock |
| `xpBonus` | `Number` | Default `0`, `min: 0` | Optional bonus XP awarded on unlock |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ code: 1 }` (`unique: true`)

---

### 2.8 `Challenge` (`challenges` collection — **Design Only, Day 21+**)

Tracks real-time peer challenge rooms created and synchronized via Socket.IO.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `roomCode` | `String` | Required, unique, uppercase | Short join code for live duel rooms |
| `hostUserId` | `ObjectId` | Ref `'User'`, required | User who created the challenge room |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Quest topic/question pool for the duel |
| `questionIds` | `[ObjectId]` | Ref `'Question'`, default `[]` | Ordered questions selected for the match |
| `participants` | `[{ userId, score, finishedAt }]` | Default `[]` | Live scores and completion timestamps |
| `status` | `String` | Enum `['waiting', 'active', 'completed', 'cancelled']`, default `'waiting'` | Room lifecycle state |
| `startedAt` | `Date` | Default `null` | Match start timestamp |
| `endedAt` | `Date` | Default `null` | Match end timestamp |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ roomCode: 1 }` (`unique: true`)
- `{ status: 1, createdAt: -1 }`

---

### 2.9 `Recommendation` (`recommendations` collection — **Design Only, Day 20+**)

Caches personalized weak-topic and next-quest recommendations generated by `ai-service` (`POST /ai/recommendations`) and stored by Express.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required | Learner receiving recommendations |
| `weakTopics` | `[{ topicTag, accuracy, attempts }]` | Default `[]` | Ranked weak topics from `QuizAttempt` stats |
| `suggestedMissionIds` | `[ObjectId]` | Ref `'Mission'`, default `[]` | Recommended quests to review or attempt next |
| `summary` | `String` | Default `''` | Short personalized study guidance |
| `source` | `String` | Enum `['ai', 'fallback']`, default `'ai'` | Indicates whether `ai-service` or deterministic fallback generated it |
| `generatedAt` | `Date` | Default `Date.now` | Used to refresh stale recommendations |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ userId: 1, generatedAt: -1 }`

---

## 3. Data Access & Security Boundaries

### 3.1 Per-Collection Access Rules

| Collection | Read Access | Write / Mutate Access |
| --- | --- | --- |
| `User` | **Owner only** for private profile (`email`, etc.); public leaderboard fields (`username`, `xp`, `level`, `trophies`) via Arena Rankings; **admin only** for full user management | **Server only** for `xp`, `level`, `streak`, `trophies`, `role`, `isActive`; **owner only** for allowed profile edits (never `role` or `isActive` from client) |
| `World` | Authenticated `"user"` and `"admin"` | **Admin only** (and seed scripts) |
| `Mission` | Authenticated `"user"` and `"admin"` (published missions only for `"user"`, subject to `UserProgress` unlock checks) | **Admin only** (and seed scripts) |
| `Question` | **Server only** for `correctAnswer`; authenticated `"user"` receives sanitized prompts/options only during unlocked quizzes; **admin only** for full CRUD | **Admin only** (and seed scripts) |
| `UserProgress` | **Owner only** (or **admin only** for support/audit) | **Server only** (updated deterministically on quiz/boss pass) |
| `QuizAttempt` | **Owner only** (or **admin only** for support/audit) | **Server only** (append-only on quiz submission) |
| `Achievement` | Authenticated `"user"` and `"admin"` | **Admin only** (and seed scripts) |
| `Challenge` | Room participants (`"user"`) and **admin only** | **Server only** (via REST/Socket.IO handlers) |
| `Recommendation` | **Owner only** | **Server only** (persisted by Express from `ai-service` output) |

### 3.2 Core Security Boundaries

1. **Server-Side Unlocking:** `UserProgress` is always checked on Express before serving locked missions or accepting quiz submissions; the React client only renders the state returned by the API.
2. **Answer & Hash Protection:** `User.passwordHash` and `Question.correctAnswer` (during active quizzes) are never sent to the client.
3. **Service Separation:** Only `server/` (Node/Express) connects to MongoDB Atlas and writes to these collections. The Python `ai-service` receives sanitized attempt summaries and topic stats over internal HTTP from Express.
