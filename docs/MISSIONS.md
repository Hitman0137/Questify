# Questify — Full JavaScript Curriculum & Missions Plan (DRAFT — Pending Approval)

> **Status:** `DRAFT` — Subject to user review and approval.
>
> **Curriculum Scope:** Questify covers the **entire JavaScript language** from beginner foundations to browser APIs, organized as **5 Worlds** containing **27 strictly sequential Quests**, **5 World Boss Battles**, and **1 Final Boss Project**.
>
> **Baseline Implementation Scope:** **World 1 (Quests 1–6)** is the fully detailed, playable Day-1/MVP baseline (complete lessons, practical exercises, and 6-question tagged quizzes). **Worlds 2–5 (Quests 7–27)** are defined below as **OUTLINE ONLY** (`OUTLINE - content to be written later`).
>
> **Data-Driven Design:** All Worlds, Quests, and Questions are stored as JSON seed data imported into MongoDB. Adding new Quests or filling in World 2–5 content requires **no application code changes**, and the Admin Mission Management module will allow adding/editing quests through the UI later.

---

## Curriculum Structure Rationale

The curriculum keeps a strict beginner-to-advanced progression (`6 + 6 + 6 + 5 + 4 = 27 quests`):
- **World 1 — Foundations (6 quests):** Core syntax, values, expressions, branching, iteration, strings, and math/coercion (`Variables & Data Types` → `Operators` → `Conditionals` → `Loops` → `Strings` → `Type Conversion & Math`).
- **World 2 — Functions & Data (6 quests):** Writing reusable functions, understanding scope/hoisting, and working with arrays and objects (`Functions` → `Scope & Hoisting` → `Arrays` → `Array Methods` → `Objects` → `Destructuring & Spread`).
- **World 3 — Modern JS (6 quests):** ES6+ upgrades, closures, execution context (`this`), OOP (`Classes & Prototypes`), modularity, and defensive error handling.
- **World 4 — Async JS (5 quests):** Asynchronous mental models from callbacks through Promises, `async`/`await`, Fetch/APIs, and the Event Loop.
- **World 5 — Browser JS (4 quests):** Applying JavaScript in the browser via the DOM, Events, Forms, and Web Storage.

*(No topics were removed from the target progression; `Arrow Functions & ES6+` remains in World 3 after mastering function declarations, expressions, and scope in World 2.)*

---

## Unlock Rules (Server-Side Enforced)

1. **Strictly Sequential — No Skipping:**
   - **Quest 1** (`Variables & Data Types`) starts **unlocked** for every newly registered player.
   - **Quest N** unlocks **only** after **Quest N−1** is completed (passing its quiz at the configured pass score threshold — currently assumed `score >= 60%`).
   - **World Boss $k$** unlocks **only** after all Quests in **World $k$** are completed.
   - **World $k+1$ (first quest)** unlocks **only** after **World Boss $k$** is defeated (`score >= passThreshold`).
   - **Final Boss Project** unlocks **only** after **all 27 Quests** and **all 5 World Bosses** are completed.
2. **Server-Side Enforcement:**
   - Express middleware/controllers verify `UserProgress` on the server before serving locked Quest details, starting a Boss Battle, or accepting quiz submissions (returning `403 Forbidden` with prerequisite metadata if locked).
   - The React UI **only displays** the locked/unlocked/completed state and never controls unlock truth on the client.

---

## Full Quest Index (5 Worlds, 27 Quests + 5 World Bosses + Final Project)

| Global # | World | Title | Game-Style Quest Name | XP | Unlock Rule | Detail Level |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | World 1: Foundations | Variables & Data Types | Memory Vaults | 100 | Unlocked by default | **FULL BASELINE** |
| 2 | World 1: Foundations | Operators | Logic Gates | 120 | Complete Quest 1 | **FULL BASELINE** |
| 3 | World 1: Foundations | Conditionals | Forks in the Neon Road | 140 | Complete Quest 2 | **FULL BASELINE** |
| 4 | World 1: Foundations | Loops | The Infinite Forge | 160 | Complete Quest 3 | **FULL BASELINE** |
| 5 | World 1: Foundations | Strings | Rune Cipher | 180 | Complete Quest 4 | **FULL BASELINE** |
| 6 | World 1: Foundations | Type Conversion & Math | Alchemist's Calculator | 200 | Complete Quest 5 | **FULL BASELINE** |
| — | **World 1 Boss** | **Foundations Boss Battle** | **The Syntax Sentinel** | **300** | Complete Quests 1–6 | **Auto (W1 Hard Pool)** |
| 7 | World 2: Functions & Data | Functions | Spellcraft Protocols | 200 | Defeat World 1 Boss | OUTLINE |
| 8 | World 2: Functions & Data | Scope & Hoisting | Shadow Bindings | 220 | Complete Quest 7 | OUTLINE |
| 9 | World 2: Functions & Data | Arrays | Data Convoys | 240 | Complete Quest 8 | OUTLINE |
| 10 | World 2: Functions & Data | Array Methods (`map`/`filter`/`reduce`) | Stream Transformers | 260 | Complete Quest 9 | OUTLINE |
| 11 | World 2: Functions & Data | Objects | Entity Blueprints | 280 | Complete Quest 10 | OUTLINE |
| 12 | World 2: Functions & Data | Destructuring & Spread | Unpack & Clone | 300 | Complete Quest 11 | OUTLINE |
| — | **World 2 Boss** | **Functions & Data Boss Battle** | **The Hydra of State** | **400** | Complete Quests 7–12 | **Auto (W2 Hard Pool)** |
| 13 | World 3: Modern JS | Arrow Functions & ES6+ | Hyperdrive Syntax | 300 | Defeat World 2 Boss | OUTLINE |
| 14 | World 3: Modern JS | Closures | Echo Chambers | 320 | Complete Quest 13 | OUTLINE |
| 15 | World 3: Modern JS | `this`, `call`, `apply` & `bind` | Context Shifter | 340 | Complete Quest 14 | OUTLINE |
| 16 | World 3: Modern JS | Classes & Prototypes | Cyber-Constructs | 360 | Complete Quest 15 | OUTLINE |
| 17 | World 3: Modern JS | Modules | Signal Relays | 380 | Complete Quest 16 | OUTLINE |
| 18 | World 3: Modern JS | Error Handling | Shield Protocol | 400 | Complete Quest 17 | OUTLINE |
| — | **World 3 Boss** | **Modern JS Boss Battle** | **The Prototype Warden** | **500** | Complete Quests 13–18 | **Auto (W3 Hard Pool)** |
| 19 | World 4: Async JS | Callbacks | Echo Hooks | 400 | Defeat World 3 Boss | OUTLINE |
| 20 | World 4: Async JS | Promises | Pact of Future Data | 420 | Complete Quest 19 | OUTLINE |
| 21 | World 4: Async JS | `async` / `await` | Temporal Sync | 440 | Complete Quest 20 | OUTLINE |
| 22 | World 4: Async JS | Fetch & APIs | Data Uplinks | 460 | Complete Quest 21 | OUTLINE |
| 23 | World 4: Async JS | Event Loop | The Chrono Engine | 480 | Complete Quest 22 | OUTLINE |
| — | **World 4 Boss** | **Async JS Boss Battle** | **The Async Leviathan** | **600** | Complete Quests 19–23 | **Auto (W4 Hard Pool)** |
| 24 | World 5: Browser JS | DOM | Reality Tree | 480 | Defeat World 4 Boss | OUTLINE |
| 25 | World 5: Browser JS | Events | Pulse Triggers | 500 | Complete Quest 24 | OUTLINE |
| 26 | World 5: Browser JS | Forms | Gatekeeper Input | 520 | Complete Quest 25 | OUTLINE |
| 27 | World 5: Browser JS | Web Storage | Memory Crystal | 550 | Complete Quest 26 | OUTLINE |
| — | **World 5 Boss** | **Browser JS Boss Battle** | **The Browser Overlord** | **700** | Complete Quests 24–27 | **Auto (W5 Hard Pool)** |
| — | **Final Boss Project** | **Capstone Build** | **The Architect's Crucible** | **1,000** | All 27 Quests + 5 World Bosses | **Guided Checklists** |

---

# WORLD 1: FOUNDATIONS (FULL BASELINE CONTENT)

> **World Theme:** Learn the core building blocks of JavaScript syntax, data types, control flow, loops, strings, and numeric conversion. Completing Quests 1–6 unlocks **World 1 Boss: The Syntax Sentinel**.

---

## Quest 1 (Global #1): Variables & Data Types — *Memory Vaults*

- **World:** World 1: Foundations
- **Global Order:** `1`
- **Title:** Variables & Data Types
- **Game-Style Quest Name:** *Memory Vaults*
- **Objective:** Store values safely using `let` and `const`, distinguish JavaScript primitive types, and inspect types with `typeof`.
- **Topic Tags:** `var-let-const`, `primitive-types`, `undefined-vs-null`, `typeof-operator`
- **XP Reward:** `100 XP`
- **Unlock Rule:** Unlocked by default on registration.
- **Lesson Topics (4):**
  1. Declaring bindings with `let` vs `const` (and why legacy `var` is avoided)
  2. Core primitives: `string`, `number`, `boolean`, `undefined`, `null`
  3. `undefined` (uninitialized) vs `null` (intentional emptiness)
  4. Inspecting types with `typeof` (including the `typeof null === "object"` quirk)
- **Practical Exercise:**
  - *Prompt:* Declare a constant `heroName` set to `"Nova"`, a mutable `heroLevel` set to `1`, and a boolean `isOnline` set to `true`. Reassign `heroLevel` to `2` and log `typeof heroName`, `typeof heroLevel`, and `typeof isOnline`.

### Quiz Plan (6 Questions)

1. **Q1.1** | `topicTag: "var-let-const"` | `difficulty: "easy"`
   - **Question:** Which keyword should you use for a variable whose binding will not be reassigned?
   - **Options:** `let`, `const`, `var`, `static`
   - **Correct Answer:** `const`

2. **Q1.2** | `topicTag: "primitive-types"` | `difficulty: "easy"`
   - **Question:** What is the data type of the value `false` in JavaScript?
   - **Options:** `string`, `number`, `boolean`, `undefined`
   - **Correct Answer:** `boolean`

3. **Q1.3** | `topicTag: "undefined-vs-null"` | `difficulty: "medium"`
   - **Question:** What value does a declared `let score;` variable hold before any value is assigned to it?
   - **Options:** `null`, `0`, `undefined`, `NaN`
   - **Correct Answer:** `undefined`

4. **Q1.4** | `topicTag: "primitive-types"` | `difficulty: "medium"`
   - **Question:** Which primitive type represents both integers and decimals (like `42` and `3.14`) in standard JavaScript?
   - **Options:** `float`, `int`, `number`, `decimal`
   - **Correct Answer:** `number`

5. **Q1.5** | `topicTag: "typeof-operator"` | `difficulty: "hard"`
   - **Question:** What does `typeof null` return in JavaScript?
   - **Options:** `"null"`, `"undefined"`, `"object"`, `"boolean"`
   - **Correct Answer:** `"object"`

6. **Q1.6** | `topicTag: "var-let-const"` | `difficulty: "hard"`
   - **Question:** What happens when you execute `const maxHp = 100; maxHp = 120;`?
   - **Options:** `maxHp` becomes `120`, It silently fails and stays `100`, It throws a `TypeError`, It throws a `SyntaxError`
   - **Correct Answer:** It throws a `TypeError`

---

## Quest 2 (Global #2): Operators — *Logic Gates*

- **World:** World 1: Foundations
- **Global Order:** `2`
- **Title:** Operators
- **Game-Style Quest Name:** *Logic Gates*
- **Objective:** Perform arithmetic, assign updates cleanly, compare values safely using strict equality, and combine boolean expressions with logical operators.
- **Topic Tags:** `arithmetic-operators`, `assignment-operators`, `strict-equality`, `logical-operators`
- **XP Reward:** `120 XP`
- **Unlock Rule:** Complete Quest 1 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Arithmetic operators (`+`, `-`, `*`, `/`, `%`, `**`) and operator precedence
  2. Compound assignment (`+=`, `-=`, `*=`) and increment/decrement (`++`, `--`)
  3. Strict equality (`===`, `!==`) vs loose equality (`==`, `!=`) and relational comparisons (`<`, `>=`)
  4. Logical operators (`&&`, `||`, `!`) and short-circuit evaluation
- **Practical Exercise:**
  - *Prompt:* Given `let xp = 80; const multiplier = 2; const hasPass = true;`, add `40` to `xp` using `+=`, compute `xp % 50`, and write a boolean expression `canEnter` that is `true` only when `xp >= 100 && hasPass === true`.

### Quiz Plan (6 Questions)

1. **Q2.1** | `topicTag: "arithmetic-operators"` | `difficulty: "easy"`
   - **Question:** What is the result of `10 % 3` in JavaScript?
   - **Options:** `3`, `1`, `0`, `3.33`
   - **Correct Answer:** `1`

2. **Q2.2** | `topicTag: "assignment-operators"` | `difficulty: "easy"`
   - **Question:** Starting with `let hp = 50;`, what is `hp` after running `hp += 25;`?
   - **Options:** `25`, `50`, `75`, `5025`
   - **Correct Answer:** `75`

3. **Q2.3** | `topicTag: "strict-equality"` | `difficulty: "medium"`
   - **Question:** What does `5 === "5"` evaluate to?
   - **Options:** `true`, `false`, `"5"`, `TypeError`
   - **Correct Answer:** `false`

4. **Q2.4** | `topicTag: "logical-operators"` | `difficulty: "medium"`
   - **Question:** Given `const level = 4; const hasKey = false;`, what does `level >= 3 && hasKey` evaluate to?
   - **Options:** `true`, `false`, `4`, `undefined`
   - **Correct Answer:** `false`

5. **Q2.5** | `topicTag: "strict-equality"` | `difficulty: "hard"`
   - **Question:** What does `0 == false` vs `0 === false` evaluate to?
   - **Options:** Both `true`, Both `false`, `true` then `false`, `false` then `true`
   - **Correct Answer:** `true` then `false`

6. **Q2.6** | `topicTag: "logical-operators"` | `difficulty: "hard"`
   - **Question:** What does `"" || "Guest" && "Hero"` evaluate to?
   - **Options:** `""`, `"Guest"`, `"Hero"`, `true`
   - **Correct Answer:** `"Hero"`

---

## Quest 3 (Global #3): Conditionals — *Forks in the Neon Road*

- **World:** World 1: Foundations
- **Global Order:** `3`
- **Title:** Conditionals
- **Game-Style Quest Name:** *Forks in the Neon Road*
- **Objective:** Direct program execution along different paths using `if/else if/else`, ternary expressions, `switch`, and truthy/falsy rules.
- **Topic Tags:** `conditionals`, `truthy-falsy`, `ternary-operator`, `switch-statement`
- **XP Reward:** `140 XP`
- **Unlock Rule:** Complete Quest 2 (`score >= 60%`).
- **Lesson Topics (4):**
  1. `if`, `else if`, and `else` branching order
  2. Truthy and falsy values (`0`, `""`, `null`, `undefined`, `NaN`, `false`)
  3. The conditional ternary operator (`condition ? a : b`)
  4. Multi-branch matching with `switch`, `case`, `break`, and `default`
- **Practical Exercise:**
  - *Prompt:* Write a conditional block for `score` (`0–100`) and `hasBonus` (`boolean`) that returns `"Rank S"` when `score >= 90 && hasBonus`, `"Pass"` when `score >= 60`, and `"Retry"` otherwise.

### Quiz Plan (6 Questions)

1. **Q3.1** | `topicTag: "conditionals"` | `difficulty: "easy"`
   - **Question:** Which block executes when the `if` condition is `false` and no `else if` condition is `true`?
   - **Options:** `then`, `else`, `finally`, `next`
   - **Correct Answer:** `else`

2. **Q3.2** | `topicTag: "ternary-operator"` | `difficulty: "easy"`
   - **Question:** Given `const hp = 0;`, what does `const status = hp > 0 ? "Alive" : "KO";` assign to `status`?
   - **Options:** `"Alive"`, `"KO"`, `true`, `0`
   - **Correct Answer:** `"KO"`

3. **Q3.3** | `topicTag: "switch-statement"` | `difficulty: "medium"`
   - **Question:** Inside a `switch` statement, what is the purpose of the `break` keyword?
   - **Options:** Restarts the `switch` from the top, Exits the `switch` so execution does not fall through to the next `case`, Throws an error if no case matches, Converts the expression to boolean
   - **Correct Answer:** Exits the `switch` so execution does not fall through to the next `case`

4. **Q3.4** | `topicTag: "conditionals"` | `difficulty: "medium"`
   - **Question:** What does `if (score >= 50) { rank = "B"; } else if (score >= 80) { rank = "A"; }` assign when `score` is `95`?
   - **Options:** `"A"`, `"B"`, `undefined`, Both `"A"` and `"B"`
   - **Correct Answer:** `"B"`

5. **Q3.5** | `topicTag: "truthy-falsy"` | `difficulty: "hard"`
   - **Question:** Which of the following values is **truthy** in JavaScript?
   - **Options:** `0`, `""`, `"false"`, `NaN`
   - **Correct Answer:** `"false"`

6. **Q3.6** | `topicTag: "switch-statement"` | `difficulty: "hard"`
   - **Question:** What is `result` after running:
     ```js
     let result = "";
     switch (2) {
       case 1: result += "A";
       case 2: result += "B";
       case 3: result += "C"; break;
       default: result += "D";
     }
     ```
   - **Options:** `"B"`, `"BC"`, `"BCD"`, `"ABC"`
   - **Correct Answer:** `"BC"`

---

## Quest 4 (Global #4): Loops — *The Infinite Forge*

- **World:** World 1: Foundations
- **Global Order:** `4`
- **Title:** Loops
- **Game-Style Quest Name:** *The Infinite Forge*
- **Objective:** Repeat actions deterministically with `for`, `while`, and `do...while` loops, and control iteration flow with `break` and `continue`.
- **Topic Tags:** `for-loop`, `while-loop`, `loop-control`, `nested-loops`
- **XP Reward:** `160 XP`
- **Unlock Rule:** Complete Quest 3 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Anatomy of a `for` loop (`initializer; condition; update`)
  2. `while` loops vs `do...while` loops (at least one execution guarantee)
  3. Controlling iterations with `break` and `continue`
  4. Avoiding off-by-one and infinite loop bugs
- **Practical Exercise:**
  - *Prompt:* Write a `for` loop from `1` to `20` that sums only even numbers, skips `12` using `continue`, and stops immediately if the running sum exceeds `50` using `break`.

### Quiz Plan (6 Questions)

1. **Q4.1** | `topicTag: "for-loop"` | `difficulty: "easy"`
   - **Question:** How many times does `for (let i = 0; i < 4; i++) { ... }` execute its body?
   - **Options:** `3`, `4`, `5`, `0`
   - **Correct Answer:** `4`

2. **Q4.2** | `topicTag: "while-loop"` | `difficulty: "easy"`
   - **Question:** Which loop is guaranteed to execute its body **at least once** even if the condition starts `false`?
   - **Options:** `for`, `while`, `do...while`, `for...in`
   - **Correct Answer:** `do...while`

3. **Q4.3** | `topicTag: "loop-control"` | `difficulty: "medium"`
   - **Question:** What does the `continue` statement do inside a loop?
   - **Options:** Immediately exits the entire loop, Skips the rest of the current iteration and jumps to the next iteration, Pauses the loop for 1 second, Restarts the loop counter at `0`
   - **Correct Answer:** Skips the rest of the current iteration and jumps to the next iteration

4. **Q4.4** | `topicTag: "for-loop"` | `difficulty: "medium"`
   - **Question:** What is the final value logged by `for (let i = 5; i > 0; i -= 2) { console.log(i); }`?
   - **Options:** `0`, `1`, `2`, `-1`
   - **Correct Answer:** `1`

5. **Q4.5** | `topicTag: "loop-control"` | `difficulty: "hard"`
   - **Question:** What is logged by:
     ```js
     let sum = 0;
     for (let i = 1; i <= 5; i++) {
       if (i === 3) continue;
       if (i === 5) break;
       sum += i;
     }
     console.log(sum);
     ```
   - **Options:** `10`, `7`, `15`, `6`
   - **Correct Answer:** `7`

6. **Q4.6** | `topicTag: "nested-loops"` | `difficulty: "hard"`
   - **Question:** How many times does `count++` run in:
     ```js
     let count = 0;
     for (let r = 0; r < 3; r++) {
       for (let c = 0; c < 4; c++) {
         if (c === 2) break;
         count++;
       }
     }
     ```
   - **Options:** `12`, `9`, `6`, `2`
   - **Correct Answer:** `6`

---

## Quest 5 (Global #5): Strings — *Rune Cipher*

- **World:** World 1: Foundations
- **Global Order:** `5`
- **Title:** Strings
- **Game-Style Quest Name:** *Rune Cipher*
- **Objective:** Build, inspect, slice, and transform text data using template literals, indexing, and core string methods while understanding string immutability.
- **Topic Tags:** `template-literals`, `string-methods`, `string-slicing`, `string-immutability`
- **XP Reward:** `180 XP`
- **Unlock Rule:** Complete Quest 4 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Template literals (`` `Hello ${user}` ``), multi-line strings, and escape characters
  2. `.length`, character access (`str[0]`), and string immutability
  3. Searching & cleaning: `.includes()`, `.indexOf()`, `.trim()`, `.toLowerCase()` / `.toUpperCase()`
  4. Extracting & splitting: `.slice()`, `.replace()` / `.replaceAll()`, `.split()`
- **Practical Exercise:**
  - *Prompt:* Given `const rawTag = "  cyber_nova  ";`, trim whitespace, convert it to uppercase, replace `"_"` with `"-"`, and format `` `HERO: ${cleaned}` ``.

### Quiz Plan (6 Questions)

1. **Q5.1** | `topicTag: "string-methods"` | `difficulty: "easy"`
   - **Question:** Which property returns the number of characters in a string `word`?
   - **Options:** `word.size`, `word.count()`, `word.length`, `word.len()`
   - **Correct Answer:** `word.length`

2. **Q5.2** | `topicTag: "template-literals"` | `difficulty: "easy"`
   - **Question:** Which character delimits a JavaScript template literal supporting `${...}` interpolation?
   - **Options:** Single quote `'`, Double quote `"`, Backtick `` ` ``, Tilde `~`
   - **Correct Answer:** Backtick `` ` ``

3. **Q5.3** | `topicTag: "template-literals"` | `difficulty: "medium"`
   - **Question:** Given `const xp = 50;`, what does `` `XP: ${xp + 10}` `` evaluate to?
   - **Options:** `"XP: 5010"`, `"XP: 60"`, `"XP: ${xp + 10}"`, `60`
   - **Correct Answer:** `"XP: 60"`

4. **Q5.4** | `topicTag: "string-slicing"` | `difficulty: "medium"`
   - **Question:** What does `"Questify".slice(0, 5)` return?
   - **Options:** `"Quest"`, `"Questi"`, `"uesti"`, `"stify"`
   - **Correct Answer:** `"Quest"`

5. **Q5.5** | `topicTag: "string-immutability"` | `difficulty: "hard"`
   - **Question:** What is logged by:
     ```js
     let name = "nova";
     name[0] = "N";
     name.toUpperCase();
     console.log(name);
     ```
   - **Options:** `"Nova"`, `"NOVA"`, `"nova"`, `TypeError`
   - **Correct Answer:** `"nova"`

6. **Q5.6** | `topicTag: "string-methods"` | `difficulty: "hard"`
   - **Question:** What does `"a-b-c".split("-").join("_")` return?
   - **Options:** `["a", "b", "c"]`, `"a_b_c"`, `"a-b-c"`, `"a b c"`
   - **Correct Answer:** `"a_b_c"`

---

## Quest 6 (Global #6): Type Conversion & Math — *Alchemist's Calculator*

- **World:** World 1: Foundations
- **Global Order:** `6`
- **Title:** Type Conversion & Math
- **Game-Style Quest Name:** *Alchemist's Calculator*
- **Objective:** Avoid implicit coercion bugs by converting types explicitly (`Number`, `String`, `Boolean`), handling `NaN`, and using `Math` utilities cleanly.
- **Topic Tags:** `type-coercion`, `explicit-conversion`, `nan-handling`, `math-object`
- **XP Reward:** `200 XP`
- **Unlock Rule:** Complete Quest 5 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Implicit type coercion pitfalls (`"5" + 2` vs `"5" - 2`)
  2. Explicit conversion: `Number()`, `parseInt()`, `parseFloat()`, `String()`, `Boolean()`
  3. Special numeric values: `NaN`, `Number.isNaN()`, `Infinity`, and floating-point precision
  4. `Math` utilities: `Math.floor()`, `Math.ceil()`, `Math.round()`, `Math.max()`, `Math.random()`
- **Practical Exercise:**
  - *Prompt:* Convert the string input `"42.8px"` safely with `parseFloat`, round it down with `Math.floor()`, and compute a random damage roll between `1` and `10` using `Math.floor(Math.random() * 10) + 1`.

### Quiz Plan (6 Questions)

1. **Q6.1** | `topicTag: "explicit-conversion"` | `difficulty: "easy"`
   - **Question:** Which expression explicitly converts `"42"` to the number `42`?
   - **Options:** `String("42")`, `Number("42")`, `Boolean("42")`, `typeof "42"`
   - **Correct Answer:** `Number("42")`

2. **Q6.2** | `topicTag: "math-object"` | `difficulty: "easy"`
   - **Question:** What does `Math.floor(4.9)` return?
   - **Options:** `5`, `4`, `4.9`, `4.5`
   - **Correct Answer:** `4`

3. **Q6.3** | `topicTag: "type-coercion"` | `difficulty: "medium"`
   - **Question:** What are the results of `"5" + 2` and `"5" - 2` respectively?
   - **Options:** `7` and `3`, `"52"` and `"52"`, `"52"` and `3`, `NaN` and `3`
   - **Correct Answer:** `"52"` and `3`

4. **Q6.4** | `topicTag: "math-object"` | `difficulty: "medium"`
   - **Question:** Which range of numbers does `Math.random()` produce?
   - **Options:** `1` to `100` inclusive, `0` (inclusive) up to `1` (exclusive), `-1` to `1` inclusive, `0` to `10` inclusive
   - **Correct Answer:** `0` (inclusive) up to `1` (exclusive)

5. **Q6.5** | `topicTag: "nan-handling"` | `difficulty: "hard"`
   - **Question:** Why does `Number("abc") === NaN` evaluate to `false`, and how should you check for `NaN`?
   - **Options:** Because `NaN` is a string; use `typeof`, Because `NaN` is not equal to anything including itself; use `Number.isNaN()`, Because `Number("abc")` returns `0`; use `=== 0`, Because `NaN` equals `undefined`; use `== null`
   - **Correct Answer:** Because `NaN` is not equal to anything including itself; use `Number.isNaN()`

6. **Q6.6** | `topicTag: "explicit-conversion"` | `difficulty: "hard"`
   - **Question:** What does `parseInt("15px", 10)` return vs `Number("15px")`?
   - **Options:** `NaN` and `15`, `15` and `NaN`, `15` and `15`, `NaN` and `NaN`
   - **Correct Answer:** `15` and `NaN`

---

# WORLD 2: FUNCTIONS & DATA (`OUTLINE - content to be written later`)

> **World Unlock Rule:** Defeat **World 1 Boss: The Syntax Sentinel**.

## Quest 7 (Global #7): Functions — *Spellcraft Protocols*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `7` | **XP Reward:** `200 XP`
- **Topic Tags:** `function-declarations`, `function-expressions`, `parameters-defaults`, `return-values`
- **Unlock Rule:** Defeat World 1 Boss (`score >= 60%`).
- **Lesson Topics (4):**
  1. Function declarations vs function expressions
  2. Parameters, arguments, and default parameter values
  3. `return` values vs `undefined` (and `console.log` vs `return`)
  4. Pure functions and breaking tasks into small helpers

## Quest 8 (Global #8): Scope & Hoisting — *Shadow Bindings*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `8` | **XP Reward:** `220 XP`
- **Topic Tags:** `global-function-block-scope`, `lexical-scope`, `hoisting`, `temporal-dead-zone`
- **Unlock Rule:** Complete Quest 7 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Global scope, function scope, and `{}` block scope
  2. Variable shadowing and scope chain lookup
  3. Hoisting behavior of `function` declarations vs `var`
  4. `let`/`const` and the Temporal Dead Zone (TDZ)

## Quest 9 (Global #9): Arrays — *Data Convoys*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `9` | **XP Reward:** `240 XP`
- **Topic Tags:** `array-indexing`, `array-mutation`, `array-iteration`, `array-search`
- **Unlock Rule:** Complete Quest 8 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Creating arrays, zero-based indexing, and `.length`
  2. Mutating methods: `.push()`, `.pop()`, `.shift()`, `.unshift()`, `.splice()`
  3. Non-mutating reads: `.slice()`, `.includes()`, `.indexOf()`
  4. Iterating over elements with `for...of`

## Quest 10 (Global #10): Array Methods (`map`/`filter`/`reduce`) — *Stream Transformers*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `10` | **XP Reward:** `260 XP`
- **Topic Tags:** `array-map`, `array-filter`, `array-reduce`, `array-find-some-every`
- **Unlock Rule:** Complete Quest 9 (`score >= 60%`).
- **Lesson Topics (5):**
  1. Transforming elements immutably with `.map()` (vs `.forEach()`)
  2. Filtering collections with `.filter()`
  3. Searching and predicates: `.find()`, `.some()`, `.every()`
  4. Accumulating totals/objects with `.reduce()`
  5. Chaining `.filter().map().reduce()` cleanly

## Quest 11 (Global #11): Objects — *Entity Blueprints*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `11` | **XP Reward:** `280 XP`
- **Topic Tags:** `object-properties`, `dynamic-keys`, `object-methods`, `object-iteration`
- **Unlock Rule:** Complete Quest 10 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Object literals, dot notation vs bracket notation (`obj[key]`)
  2. Adding, updating, deleting properties, and optional chaining (`?.`)
  3. Object methods and shorthand syntax
  4. Inspecting objects with `Object.keys()`, `Object.values()`, `Object.entries()`

## Quest 12 (Global #12): Destructuring & Spread — *Unpack & Clone*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 2: Functions & Data | **Global Order:** `12` | **XP Reward:** `300 XP`
- **Topic Tags:** `destructuring`, `spread-operator`, `rest-parameters`, `shallow-copy`
- **Unlock Rule:** Complete Quest 11 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Array destructuring and skipping/defaulting elements
  2. Object destructuring, renaming (`{ name: heroName }`), and defaults
  3. Spread syntax (`...`) for cloning/merging arrays and objects (shallow copy caveats)
  4. Rest syntax (`...args`) in functions and destructuring

---

# WORLD 3: MODERN JS (`OUTLINE - content to be written later`)

> **World Unlock Rule:** Defeat **World 2 Boss: The Hydra of State**.

## Quest 13 (Global #13): Arrow Functions & ES6+ — *Hyperdrive Syntax*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `13` | **XP Reward:** `300 XP`
- **Topic Tags:** `arrow-functions`, `implicit-return`, `nullish-coalescing`, `es6-collections`
- **Unlock Rule:** Defeat World 2 Boss (`score >= 60%`).
- **Lesson Topics (4):**
  1. Arrow function syntax, implicit returns, and returning object literals `({})`
  2. Nullish coalescing (`??`) vs logical OR (`||`)
  3. Enhanced object literals and computed property names
  4. `Set` and `Map` fundamentals for unique collections and key-value maps

## Quest 14 (Global #14): Closures — *Echo Chambers*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `14` | **XP Reward:** `320 XP`
- **Topic Tags:** `closures`, `private-state`, `function-factories`, `loop-closures`
- **Unlock Rule:** Complete Quest 13 (`score >= 60%`).
- **Lesson Topics (4):**
  1. How closures capture outer lexical environments
  2. Building private state & counters with closures
  3. Function factories and partial configuration
  4. Classic loop-closure pitfalls (`var` vs `let`)

## Quest 15 (Global #15): `this`, `call`, `apply` & `bind` — *Context Shifter*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `15` | **XP Reward:** `340 XP`
- **Topic Tags:** `this-binding`, `call-apply-bind`, `arrow-this`
- **Unlock Rule:** Complete Quest 14 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Implicit `this` binding on method calls (and losing `this` on detached functions)
  2. Explicit binding with `.call()`, `.apply()`, and `.bind()`
  3. Lexical `this` inside arrow functions vs regular functions
  4. Global/strict-mode `this` behavior

## Quest 16 (Global #16): Classes & Prototypes — *Cyber-Constructs*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `16` | **XP Reward:** `360 XP`
- **Topic Tags:** `prototypes`, `es6-classes`, `inheritance`, `static-private-fields`
- **Unlock Rule:** Complete Quest 15 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Prototype chains and `Object.getPrototypeOf`
  2. `class` syntax, `constructor`, and instance methods
  3. Inheritance with `extends` and `super`
  4. `static` methods, getters/setters, and `#private` fields

## Quest 17 (Global #17): Modules — *Signal Relays*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `17` | **XP Reward:** `380 XP`
- **Topic Tags:** `es-modules`, `named-default-exports`, `dynamic-import`
- **Unlock Rule:** Complete Quest 16 (`score >= 60%`).
- **Lesson Topics (3):**
  1. Why modules exist (encapsulation & dependency graphs)
  2. Named exports vs default exports (`export` / `import`)
  3. Re-exporting barrels, module scope, and intro to CommonJS vs ESM

## Quest 18 (Global #18): Error Handling — *Shield Protocol*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 3: Modern JS | **Global Order:** `18` | **XP Reward:** `400 XP`
- **Topic Tags:** `try-catch-finally`, `throw-errors`, `custom-error-classes`
- **Unlock Rule:** Complete Quest 17 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Built-in error types (`TypeError`, `ReferenceError`, `SyntaxError`)
  2. `try`, `catch`, and `finally` execution flow
  3. Throwing defensive errors (`throw new Error(...)`)
  4. Creating custom `Error` subclasses for domain validation

---

# WORLD 4: ASYNC JS (`OUTLINE - content to be written later`)

> **World Unlock Rule:** Defeat **World 3 Boss: The Prototype Warden**.

## Quest 19 (Global #19): Callbacks — *Echo Hooks*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 4: Async JS | **Global Order:** `19` | **XP Reward:** `400 XP`
- **Topic Tags:** `sync-vs-async`, `callbacks`, `timers`, `callback-hell`
- **Unlock Rule:** Defeat World 3 Boss (`score >= 60%`).
- **Lesson Topics (3):**
  1. Synchronous blocking vs asynchronous non-blocking execution
  2. Passing callbacks to `setTimeout`, `setInterval`, and event-driven APIs
  3. Error-first callbacks and nested "callback hell" limitations

## Quest 20 (Global #20): Promises — *Pact of Future Data*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 4: Async JS | **Global Order:** `20` | **XP Reward:** `420 XP`
- **Topic Tags:** `promise-states`, `then-catch-finally`, `promise-combinators`
- **Unlock Rule:** Complete Quest 19 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Promise states (`pending`, `fulfilled`, `rejected`)
  2. Consuming & chaining with `.then()`, `.catch()`, and `.finally()`
  3. Creating Promises with `new Promise((resolve, reject) => ...)`
  4. Combinators: `Promise.all`, `Promise.race`, `Promise.allSettled`

## Quest 21 (Global #21): `async` / `await` — *Temporal Sync*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 4: Async JS | **Global Order:** `21` | **XP Reward:** `440 XP`
- **Topic Tags:** `async-await`, `async-error-handling`, `sequential-vs-parallel`
- **Unlock Rule:** Complete Quest 20 (`score >= 60%`).
- **Lesson Topics (4):**
  1. `async` functions always returning a Promise
  2. Pausing execution cleanly with `await`
  3. Handling rejections with `try / catch`
  4. Running independent awaits sequentially vs concurrently with `Promise.all`

## Quest 22 (Global #22): Fetch & APIs — *Data Uplinks*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 4: Async JS | **Global Order:** `22` | **XP Reward:** `460 XP`
- **Topic Tags:** `fetch-api`, `http-methods-json`, `response-ok-check`
- **Unlock Rule:** Complete Quest 21 (`score >= 60%`).
- **Lesson Topics (4):**
  1. HTTP basics (`GET`, `POST`, headers, status codes) and JSON parsing (`JSON.parse` / `JSON.stringify`)
  2. Making `fetch()` requests and awaiting `response.json()`
  3. Why `fetch()` only rejects on network errors — checking `response.ok`
  4. Sending JSON payloads (`method`, `headers`, `body`) cleanly

## Quest 23 (Global #23): Event Loop — *The Chrono Engine*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 4: Async JS | **Global Order:** `23` | **XP Reward:** `480 XP`
- **Topic Tags:** `call-stack`, `task-queue`, `microtask-queue`, `execution-order`
- **Unlock Rule:** Complete Quest 22 (`score >= 60%`).
- **Lesson Topics (4):**
  1. The single-threaded Call Stack and Web/Runtime APIs
  2. Macrotask Queue (`setTimeout`) vs Microtask Queue (`Promise.then`, `queueMicrotask`)
  3. Predicting exact console execution order across sync, microtasks, and timers
  4. Avoiding main-thread starvation

---

# WORLD 5: BROWSER JS (`OUTLINE - content to be written later`)

> **World Unlock Rule:** Defeat **World 4 Boss: The Async Leviathan**.

## Quest 24 (Global #24): DOM — *Reality Tree*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 5: Browser JS | **Global Order:** `24` | **XP Reward:** `480 XP`
- **Topic Tags:** `dom-selectors`, `dom-manipulation`, `classes-attributes`
- **Unlock Rule:** Defeat World 4 Boss (`score >= 60%`).
- **Lesson Topics (4):**
  1. The Document Object Model tree (`document`, nodes, elements)
  2. Querying elements: `querySelector`, `querySelectorAll`, `getElementById`
  3. Updating content safely (`textContent` vs `innerHTML`) and styles/`classList`
  4. Creating, appending, and removing elements (`createElement`, `append`, `remove`)

## Quest 25 (Global #25): Events — *Pulse Triggers*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 5: Browser JS | **Global Order:** `25` | **XP Reward:** `500 XP`
- **Topic Tags:** `event-listeners`, `event-object`, `bubbling-delegation`
- **Unlock Rule:** Complete Quest 24 (`score >= 60%`).
- **Lesson Topics (4):**
  1. Registering listeners with `addEventListener` (`click`, `input`, `keydown`)
  2. Inspecting the `event` object (`event.target`, `event.currentTarget`, `preventDefault`)
  3. Event bubbling, capturing, and `stopPropagation()`
  4. Event delegation for dynamic lists

## Quest 26 (Global #26): Forms — *Gatekeeper Input*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 5: Browser JS | **Global Order:** `26` | **XP Reward:** `520 XP`
- **Topic Tags:** `form-submit`, `form-data`, `client-validation`
- **Unlock Rule:** Complete Quest 25 (`score >= 60%`).
- **Lesson Topics (3):**
  1. Intercepting form submission with `submit` + `event.preventDefault()`
  2. Reading inputs cleanly (`FormData`, `.value`, checkboxes/radios)
  3. Client-side validation rules and accessible inline error messages

## Quest 27 (Global #27): Web Storage — *Memory Crystal*
- **Status:** `OUTLINE - content to be written later`
- **World:** World 5: Browser JS | **Global Order:** `27` | **XP Reward:** `550 XP`
- **Topic Tags:** `local-storage`, `session-storage`, `json-serialization`
- **Unlock Rule:** Complete Quest 26 (`score >= 60%`).
- **Lesson Topics (3):**
  1. `localStorage` vs `sessionStorage` lifecycles and limits
  2. `setItem`, `getItem`, `removeItem`, `clear`
  3. Serializing objects/arrays with `JSON.stringify` / `JSON.parse` (with `try/catch` safety)

---

## World Boss Battles (Cumulative World Gates)

Each World concludes with a **World Boss Battle** that acts as the gatekeeper to the next World:

| World Boss | Boss Name | Unlock Rule | Question Pool Source | XP Reward | Unlocks |
| --- | --- | --- | --- | --- | --- |
| World 1 Boss | *The Syntax Sentinel* | Complete Quests 1–6 | Dynamically sampled from the `hard` questions of Quests 1–6 (12-question pool) | `300 XP` | World 2 (Quest 7) + World 1 Trophy |
| World 2 Boss | *The Hydra of State* | Complete Quests 7–12 | Dynamically sampled from the `hard` questions of Quests 7–12 | `400 XP` | World 3 (Quest 13) + World 2 Trophy |
| World 3 Boss | *The Prototype Warden* | Complete Quests 13–18 | Dynamically sampled from the `hard` questions of Quests 13–18 | `500 XP` | World 4 (Quest 19) + World 3 Trophy |
| World 4 Boss | *The Async Leviathan* | Complete Quests 19–23 | Dynamically sampled from the `hard` questions of Quests 19–23 | `600 XP` | World 5 (Quest 24) + World 4 Trophy |
| World 5 Boss | *The Browser Overlord* | Complete Quests 24–27 | Dynamically sampled from the `hard` questions of Quests 24–27 | `700 XP` | **Final Boss Project** + World 5 Trophy |

- **No duplicate content authoring needed:** Because every Quest includes `hard` tagged questions, each World Boss Battle automatically selects cumulative `hard` questions from that World's quests.
- **Boss Battle Rules:** Uses the same Boss HP bar, timer, and server-side pass threshold (`score >= passThreshold`). Failing lets the hero review weak topics with the **AI Guide** and retry immediately.

---

## Final Boss Project — *The Architect's Crucible*

- **Unlock Rule:** Strictly unlocks **only after ALL 27 Quests AND ALL 5 World Bosses are complete**.
- **Baseline Implementation:** Players choose **1 of 3 guided capstone projects** and complete an interactive **Requirements & Acceptance Checklist** (saved in `UserProgress`; optional repository/demo URL field). Submitting all verified checklist items defeats the Final Boss.
- **Reward:** `+1,000 XP` + Legendary Trophy: **Grandmaster of JavaScript**.

### Option A: Neon Task Commander (To-Do App)
- **Requirements Checklist:**
  1. Add tasks with title, priority (`low`/`medium`/`high`), and form validation.
  2. Filter tasks (`All`, `Active`, `Completed`) using array `.filter()`.
  3. Toggle completion and delete tasks via DOM event delegation.
  4. Persist tasks in `localStorage` with `JSON.stringify`/`JSON.parse`.
  5. Handle empty state and corrupted storage gracefully with `try/catch`.
- **Acceptance Criteria:** Tasks survive a full page reload; empty titles cannot be submitted; filters accurately update visible count without mutating source state inconsistently.

### Option B: Cyber-Trivia Arena (Quiz Game)
- **Requirements Checklist:**
  1. Fetch or load a JSON bank of questions (`async/await` + `try/catch` error state).
  2. Track score, streak combo, and countdown timer per question using closures/state.
  3. Render dynamic question cards and instant correct/wrong DOM feedback.
  4. Save high score and player initials to `localStorage`.
  5. Support Play Again reset without reloading the page.
- **Acceptance Criteria:** Timer stops cleanly on answer or expiry; invalid/failed fetch shows retry UI; highest score persists across browser refreshes.

### Option C: Loot & Gold Ledger (Expense Tracker)
- **Requirements Checklist:**
  1. Add income/expense entries with amount validation (`Number`, `> 0`) and category tags.
  2. Compute total balance, income, and expenses dynamically with `.reduce()`.
  3. Filter entries by category or month and delete individual items cleanly.
  4. Persist ledger history in `localStorage`.
  5. Export or display formatted currency/summary cards cleanly on mobile & desktop.
- **Acceptance Criteria:** Balance updates immediately on add/delete; invalid numbers (`NaN`, negative, blank) are blocked with inline feedback; totals match ledger entries after reload.

---

## Decisions for Me (Pending User Confirmation)

1. **Passing Score Threshold:** Currently assumed **`score >= 60%`** (e.g., 4/6 on a Quest quiz) to complete a Quest / defeat a World Boss and unlock the next stage. Should we keep `60%` or change it (e.g., `70%` for World Bosses)?
2. **World Boss Question Count:** When sampling from a World's `hard` question pool (e.g., 12 hard questions in World 1), should a World Boss Battle ask **6 questions** or **8–10 questions**?
3. **Final Boss Project Submission:** Confirm whether the baseline is purely a **self-verified checklist** (plus optional GitHub link field) without automated test execution.
