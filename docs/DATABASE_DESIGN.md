# Questify — Database Design (`MongoDB` + `Mongoose`)

> **Status:** Day 4 Design Document (design only for curriculum/progress/quiz models; only `User` is implemented in code on Day 4).
> **Database:** MongoDB Atlas (via Mongoose ODM in `server/models/`).
> **Naming Convention:** Database collections, models, and fields use clean, domain-standard terminology (`User`, `World`, `Mission`, `Question`, `UserProgress`, `QuizAttempt`). Game-themed labels (`Hero HQ`, `World Map`, `Quest`, `Boss Battle`, `Trophies`) belong strictly to the UI layer.

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    USER ||--o| USER_PROGRESS : "has"
    USER ||--o{ QUIZ_ATTEMPT : "submits"
    WORLD ||--o{ MISSION : "contains"
    MISSION ||--o{ QUESTION : "has"
    MISSION ||--o{ QUIZ_ATTEMPT : "targeted by"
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
        date createdAt
        date updatedAt
    }

    WORLD {
        ObjectId _id PK
        number order UK
        string title
        string gameName
        string description
        string bossName
        number bossXpReward
        string bossTrophyId
    }

    MISSION {
        ObjectId _id PK
        ObjectId worldId FK
        number globalOrder UK
        string title
        string gameName
        string objective
        array topicTags
        number xpReward
        number passThreshold
        array lessonSections
        object practicalExercise
        string status
        boolean isPublished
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
```

---

## 2. Collection Schemas

### 2.1 `User` (`users` collection — **Implemented on Day 4**)

Stores learner and admin accounts, authentication credentials, and top-level progression summary fields used across Hero HQ and Arena Rankings.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated | Primary key |
| `username` | `String` | Required, unique, trimmed, `minlength: 3`, `maxlength: 30` | Display/handle name |
| `email` | `String` | Required, unique, lowercase, trimmed | Used for login |
| `passwordHash` | `String` | Required, `select: false` | `bcrypt` hash (minimum 10 salt rounds); never returned in API responses |
| `role` | `String` | Enum `['user', 'admin']`, default `'user'` | Role-based access control for admin mission management |
| `xp` | `Number` | Default `0`, `min: 0` | Total accumulated experience points |
| `level` | `Number` | Default `1`, `min: 1` | Derived deterministically from `xp` |
| `streak` | `Number` | Default `0`, `min: 0` | Consecutive active learning days |
| `lastActiveDate` | `Date` | Default `null` | Used to compute daily streak continuation/reset |
| `trophies` | `[String]` | Default `[]` | Unlocked achievement/trophy identifiers |
| `createdAt` | `Date` | Mongoose `timestamps: true` | Account creation timestamp |
| `updatedAt` | `Date` | Mongoose `timestamps: true` | Last profile/progress update |

**Indexes:**
- `{ email: 1 }` (`unique: true`)
- `{ username: 1 }` (`unique: true`)
- `{ xp: -1 }` (for leaderboard / Arena Rankings queries)

**Security Rules:**
- `passwordHash` uses `select: false` and is stripped in JSON serialization (`toJSON` / safe user mapper).
- Plaintext passwords are never stored, logged, or returned.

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
| `worldId` | `ObjectId` | Ref `'World'`, required | Parent World |
| `globalOrder` | `Number` | Required, unique, `min: 1` | Strict sequential order (`1..27`) |
| `title` | `String` | Required, trimmed | Domain title, e.g., `"Variables & Data Types"` |
| `gameName` | `String` | Required, trimmed | UI quest title, e.g., `"Memory Vaults"` |
| `objective` | `String` | Required | Learning objective summary |
| `topicTags` | `[String]` | Required, non-empty | e.g., `["var-let-const", "primitive-types"]` |
| `xpReward` | `Number` | Required, `min: 0` | XP awarded on first completion |
| `passThreshold` | `Number` | Default `60`, `min: 0`, `max: 100` | Minimum percentage score to pass & unlock next quest |
| `lessonSections` | `[{ title, body, codeExample }]` | Default `[]` | Structured readable lesson blocks |
| `practicalExercise` | `{ prompt, starterCode, expectedHints }` | Optional | Interactive exercise prompt and guidance |
| `status` | `String` | Enum `['full', 'outline']`, default `'outline'` | Distinguishes playable World 1 baseline from World 2–5 outlines |
| `isPublished` | `Boolean` | Default `true` | Admin visibility toggle |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ globalOrder: 1 }` (`unique: true`)
- `{ worldId: 1, globalOrder: 1 }`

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
| `userId` | `ObjectId` | Ref `'User'`, required, unique | 1-to-1 with `User` |
| `unlockedMissionIds` | `[ObjectId]` | Ref `'Mission'`, default `[Quest 1]` | Missions currently unlocked for the user |
| `completedMissions` | `[{ missionId, bestScore, xpAwarded, completedAt }]` | Default `[]` | Tracks completed quests and best score |
| `defeatedWorldBosses` | `[{ worldId, score, defeatedAt }]` | Default `[]` | Defeating World Boss `k` unlocks World `k + 1` |
| `finalBossProject` | `{ selectedOption, checklist, repoUrl, completedAt }` | Default `null` | Capstone build state (`Option A/B/C`) |
| `createdAt` | `Date` | `timestamps: true` | — |
| `updatedAt` | `Date` | `timestamps: true` | — |

**Indexes:**
- `{ userId: 1 }` (`unique: true`)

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

## 3. Data Access & Security Boundaries

1. **Server-Side Unlocking:** `UserProgress` is always checked on Express before serving locked missions or accepting quiz submissions; the React client only renders the state returned by the API.
2. **Answer & Hash Protection:** `User.passwordHash` and `Question.correctAnswer` (during active quizzes) are never sent to the client.
3. **Service Separation:** Only `server/` (Node/Express) connects to MongoDB Atlas and writes to these collections. The Python `ai-service` receives sanitized attempt summaries and topic stats over internal HTTP from Express.
