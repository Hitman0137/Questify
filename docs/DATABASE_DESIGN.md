# Questify — Database Design (`MongoDB` + `Mongoose`)

> **Status:** Day 8 Design Document (learning paths/worlds/missions/progress models)
> **Database:** MongoDB Atlas (via Mongoose ODM in `server/models/`).
> **Naming Convention:** Database collections, models, and fields use clean, domain-standard terminology (`User`, `World`, `Mission`, `Question`, `UserProgress`, `QuizAttempt`, `Achievement`, `Challenge`, `Recommendation`). In the UI layer, `World` maps to `LearningPath` (`World Map`) and `Mission` maps to `Quest` (alongside `Hero HQ`, `Boss Battle`, `Trophies`, `Arena Rankings`, `AI Guide`). User roles are strictly `"user"` and `"admin"`.

---
**Note:** Collections and indexes are created automatically by Mongoose when the models are first loaded.

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    USER ||--o{ USER_PROGRESS : "has"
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
        string gameName
        boolean isPublished
        date createdAt
        date updatedAt
    }

    WORLD {
        ObjectId _id PK
        string name
        string slug UK
        string description
        number order
        ObjectId learningPath FK
        string gameName
        boolean isPublished
        date createdAt
        date updatedAt
    }

    MISSION {
        ObjectId _id PK
        ObjectId world FK
        string title
        string slug UK
        string description
        number order
        string gameName
        number requiredScore
        number xpReward
        array topicTags
        object lessonSections
        object exercise
        boolean isBoss
        boolean isPublished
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
        date createdAt
        date updatedAt
    }

    USER_PROGRESS {
        ObjectId _id PK
        ObjectId user FK
        ObjectId mission FK
        string status
        number score
        number xpEarned
        date completedAt
        date createdAt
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
        date createdAt
        date updatedAt
    }

    CHALLENGE {
        ObjectId _id PK
        string roomCode UK
        ObjectId hostUserId FK
        ObjectId missionId FK
        array questionIds
        array participants
        string status
        date startedAt
        date endedAt
        date createdAt
        date updatedAt
    }

    RECOMMENDATION {
        ObjectId _id PK
        ObjectId userId FK
        array weakTopics
        array suggestedMissionIds
        string summary
        string source
        date generatedAt
        date createdAt
        date updatedAt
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

### 2.2 `LearningPath` (`learningpaths` collection — **Implemented Day 8**)

Represents a learning path (e.g., "JavaScript"). Users can progress through worlds and missions within a path.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `name` | `String` | Required, trimmed | e.g., `"JavaScript"` |
| `slug` | `String` | Required, unique, lowercase, trimmed | URL-friendly identifier (pattern: lowercase letters, numbers, hyphens) |
| `description` | `String` | Required, trimmed | Learning path summary |
| `order` | `Number` | Default `0` | For sorting learning paths |
| `gameName` | `String` | Trimmed | UI display name (e.g., `"The Codex"`) |
| `isPublished` | `Boolean` | Default `true` | Whether the learning path is visible to users |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ slug: 1 }` (`unique: true`)
- `{ order: 1 }`

---

### 2.3 `World` (`worlds` collection — **Implemented Day 8**)

Represents a curriculum World (e.g., "Foundations", "Functions & Data"), each concluding with a cumulative World Boss Battle.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `name` | `String` | Required, trimmed | e.g., `"Foundations"` |
| `slug` | `String` | Required, unique, lowercase, trimmed | URL-friendly identifier (pattern: lowercase letters, numbers, hyphens) |
| `description` | `String` | Required, trimmed | World theme summary |
| `order` | `Number` | Required, `min: 1` | Sequential position within the LearningPath |
| `gameName` | `String` | Trimmed | UI theme name (e.g., `"World 1: Foundations"`) |
| `learningPath` | `ObjectId` | Ref `'LearningPath'`, required | Parent learning path |
| `isPublished` | `Boolean` | Default `true` | Whether the world is visible to users |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ learningPath: 1, order: 1 }` (`unique: true`) - ensures unique order per learning path
- `{ slug: 1 }` (`unique: true`)

---

### 2.4 `Mission` (`missions` collection — **Implemented Day 8**)

Represents each Quest in the curriculum. A World Boss is identified by `isBoss: true`.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `title` | `String` | Required, trimmed, `maxlength: 100` | Domain title, e.g., `"Variables & Data Types"` |
| `slug` | `String` | Required, unique, lowercase, trimmed | URL-friendly identifier |
| `description` | `String` | Trimmed | Learning objective summary |
| `world` | `ObjectId` | Ref `'World'`, required | Parent World |
| `order` | `Number` | Required, `min: 1` | Sequential position within the World |
| `gameName` | `String` | Trimmed | UI display name |
| `requiredScore` | `Number` | Default `60`, `min: 0`, `max: 100` | Minimum percentage score to pass |
| `xpReward` | `Number` | Required, `min: 0` | XP awarded on first completion |
| `topicTags` | `[String]` | Trimmed, lowercase | Tags for AI recommendations and adaptive difficulty |
| `lessonSections` | `[{ heading, body }]` | — | Lesson content (plain text/markdown); client renders as text |
| `exercise` | `{ prompt, starterCode, hint }` | Optional | Practical exercise fields |
| `isBoss` | `Boolean` | Default `false` | Whether this is a World Boss mission |
| `isPublished` | `Boolean` | Default `true` | Whether the mission is visible to users |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ world: 1, order: 1 }` (`unique: true`) - ensures unique order per world
- `{ world: 1, isBoss: 1 }` (`unique: true`, partial: `isBoss: true`) - ensures at most one boss per world
- `{ slug: 1 }` (`unique: true`)

---

### 2.5 `Question` (`questions` collection — **Design Only, Day 13+**)

Stores quiz questions linked to a `Mission`, tagged by `topicTag` and `difficulty` for Boss Battles, World Boss hard pools, and adaptive difficulty selection.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Parent Quest |
| `prompt` | `String` | Required | Question text |
| `codeSnippet` | `String` | Default `''` | Optional JS snippet for code-output questions |
| `options` | `[String]` | Required, `validate: length >= 2` | Multiple-choice options |
| `correctAnswer` | `String` | Required | Must match one entry in `options` (Server-only secret, never sent to a client) |
| `explanation` | `String` | Default `''` | Short explanation shown after answering or used as AI fallback |
| `topicTag` | `String` | Required, lowercase, trimmed | Copied from `Question` at submission time to `QuizAttempt` |
| `difficulty` | `String` | Enum `['easy', 'medium', 'hard']`, required | Copied from `Question` at submission time to `QuizAttempt`; World Bosses sample dynamically from `'hard'` questions |
| `questionType` | `String` | Enum `['mcq', 'code_output']`, default `'mcq'` | Question format |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ missionId: 1, difficulty: 1 }`
- `{ topicTag: 1, difficulty: 1 }`

---

### 2.6 `UserProgress` (`userprogresses` collection — **Implemented Day 8**)

Server-side source of truth for sequential unlocking (`403 Forbidden` enforcement). One document per (user, mission) pair.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `user` | `ObjectId` | Ref `'User'`, required | Reference to the learner |
| `mission` | `ObjectId` | Ref `'Mission'`, required | Reference to the mission |
| `status` | `String` | Enum `['in_progress', 'completed']`, default `'in_progress'` | Mission completion status (server-write-only) |
| `score` | `Number` | `min: 0`, `max: 100`, default `0` | Score achieved (for quizzes/boss battles) (server-write-only) |
| `xpEarned` | `Number` | `min: 0`, default `0` | XP earned from this mission (server-write-only) |
| `completedAt` | `Date` | — | When the mission was completed (server-write-only) |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ user: 1, mission: 1 }` (`unique: true`) - one progress document per (user, mission) pair
- `{ user: 1, status: 1 }` - for querying active missions per user
- `{ mission: 1 }` - for querying progress by mission

---

### 2.7 `QuizAttempt` (`quizattempts` collection — **Design Only, Day 13+**)

Append-only log of answered quiz questions. Powers the Python `ai-service` contracts in `docs/AI_FEATURES.md`:
- `POST /ai/adaptive/next-difficulty` (sliding window of recent `{ questionId, topicTag, difficulty, isCorrect, timeTakenSec, createdAt }`)
- `POST /ai/recommendations` (per-`topicTag` accuracy and attempt counts)

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required | Learner who answered |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Quest (or World Boss source mission) |
| `questionId` | `ObjectId` | Ref `'Question'`, required | The answered question |
| `topicTag` | `String` | Required | Copied from `Question` at submission time |
| `difficulty` | `String` | Enum `['easy', 'medium', 'hard']`, required | Copied from `Question` at submission time |
| `selectedAnswer` | `String` | Required | User's submitted option |
| `isCorrect` | `Boolean` | Required | Evaluated server-side |
| `timeTakenSec` | `Number` | Default `0`, `min: 0` | Seconds spent on the question |
| `mode` | `String` | Enum `['quest', 'world_boss', 'adaptive_practice', 'peer_challenge']`, default `'quest'` | Context of the attempt |
| `createdAt` | `Date` | `timestamps: { createdAt: true, updatedAt: false }` | Used for recency weighting |

**Indexes:**
- `{ userId: 1, createdAt: -1 }` (recent attempts sliding window)
- `{ userId: 1, topicTag: 1 }` (weak-topic accuracy aggregation)
- `{ userId: 1, questionId: 1 }`

---

### 2.8 `Achievement` (`achievements` collection — **Design Only, Day 12+**)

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

### 2.9 `Challenge` (`challenges` collection — **Design Only, Day 21+**)

Tracks real-time peer challenge rooms created and synchronized via Socket.IO.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `roomCode` | `String` | Required, unique, uppercase | Short join code for live duel rooms |
| `hostUserId` | `ObjectId` | Ref `'User'`, required | User who created the challenge room |
| `missionId` | `ObjectId` | Ref `'Mission'`, required | Quest topic/question pool for the duel |
| `questionIds` | `[ObjectId]` | Ref `'Question'`, default `[]` | Questions selected for the match |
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

### 2.10 `Recommendation` (`recommendations` collection — **Design Only, Day 20+**)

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

## 3. Unlock Chain (Server-Side Computed)

The server computes unlock eligibility based on mission order — nothing is stored:

1. **First Mission**: The first quest of the first world is **always unlocked** for every user. **No `UserProgress` record is created** for it; it is unlocked by design, not by stored state.
2. **Next Mission**: Unlocks when the previous mission in the same world is completed (status === 'completed').
3. **Next World's First Mission**: Unlocks when the previous world's boss mission is completed (the mission with `isBoss: true`).
4. **Final Boss Project**: Unlocks when all 27 quests and all 5 world bosses are completed (32 missions in the database in total).

The pass score for unlocking is documented in `docs/MISSIONS.md` as **`score >= 60%`**.

---

## 4. Server-write-only Fields

The following fields can be read by clients but can NEVER be set by clients; only the server writes them:

### (A) Server-write-only (the owner can READ them, only the server WRITES them):
- **UserProgress:** `status`, `score`, `xpEarned`, `completedAt`
- **User:** `xp`, `level`, `streak`, `trophies`, `role`, `isActive`

### (B) Server-only secrets (NEVER sent to a client):
- **User:** `passwordHash`
- **Question:** `correctAnswer` (it is revealed only as feedback AFTER that question was submitted, never before)

---

## 5. Data Access & Security Boundaries

### 5.1 Per-Collection Access Rules

| Collection | Read Access | Write / Mutate Access |
| --- | --- | --- |
| `User` | **Owner only** for private profile (`email`, etc.); public leaderboard fields (`username`, `xp`, `level`, `trophies`) via Arena Rankings; **admin only** for full user management | **Server only** for `xp`, `level`, `streak`, `trophies`, `role`, `isActive`; **owner only** for allowed profile edits (never `role` or `isActive` from client) |
| `World` | Authenticated `"user"` and `"admin"` (published worlds only for `"user"`) | **Admin only** (and seed scripts) |
| `Mission` | Authenticated `"user"` and `"admin"` (published missions only for `"user"`, subject to `UserProgress` unlock checks) | **Admin only** (and seed scripts) |
| `Question` | Questions are NOT in mission detail; served only by the quiz endpoint (Day 13), only for unlocked quests, with `correctAnswer` removed; write is **admin only** (and seed scripts) |

| `UserProgress` | **Owner only** (or **admin only** for support/audit) | **Server only** (updated deterministically on quiz/boss pass) |
| `QuizAttempt` | **Owner only** (or **admin only** for support/audit) | **Server only** (append-only on quiz submission) |
| `Achievement` | Authenticated `"user"` and `"admin"` | **Admin only** (and seed scripts) |
| `Challenge` | Room participants (`"user"`) and **admin only** | **Server only** (via REST/Socket.IO handlers) |
| `Recommendation` | **Owner only** | **Server only** (persisted by Express from `ai-service` output) |

### 5.2 Core Security Boundaries

1. **Server-Side Unlocking:** `UserProgress` is always checked on Express before serving locked missions or accepting quiz submissions; the React client only renders the state returned by the API.
2. **Answer & Hash Protection:** `User.passwordHash` and `Question.correctAnswer` (during active quizzes) are never sent to the client.
3. **Service Separation:** Only `server/` (Node/Express) connects to MongoDB Atlas and writes to these collections. The Python `ai-service` receives sanitized attempt summaries and topic stats over internal HTTP from Express.