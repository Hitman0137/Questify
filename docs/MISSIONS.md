# Questify — JavaScript Missions Plan (DRAFT — Pending Approval)

> **Status:** `DRAFT` — Subject to user review and approval.
>
> **Curriculum Design:** Five sequential JavaScript missions (*Quests*). Every quiz question includes explicit `topicTag` and `difficulty` (`easy`, `medium`, `hard`) tags to power **Adaptive Learning** and **Personalized Recommendations**.

---

## Summary Table

| Order | Mission Title | Unlock Condition | XP Reward | Quiz Questions |
| --- | --- | --- | --- | --- |
| 1 | Variables & Data Types | Unlocked by default for new users | 100 XP | 6 (2 easy, 2 medium, 2 hard) |
| 2 | Operators & Conditionals | Complete Mission 1 (`score >= 60%`) | 150 XP | 6 (2 easy, 2 medium, 2 hard) |
| 3 | Functions | Complete Mission 2 (`score >= 60%`) | 200 XP | 6 (2 easy, 2 medium, 2 hard) |
| 4 | Arrays & Loops | Complete Mission 3 (`score >= 60%`) | 250 XP | 6 (2 easy, 2 medium, 2 hard) |
| 5 | Objects & Closures (Intro) | Complete Mission 4 (`score >= 60%`) | 300 XP | 6 (2 easy, 2 medium, 2 hard) |

---

## Mission 1: Variables & Data Types

- **Title:** Variables & Data Types
- **Objective:** Understand how JavaScript stores values in memory using `let` and `const`, distinguish primitive data types, and inspect types safely.
- **Unlock Condition:** Unlocked by default on account creation.
- **XP Reward:** `100 XP`
- **Lesson Topics (4):**
  1. Declaring variables with `let` vs `const` (and why `var` is legacy)
  2. Primitive types: `string`, `number`, `boolean`, `undefined`, `null`
  3. Template literals (`\`Hello, ${name}\``) and string basics
  4. Checking types with `typeof` (including the `typeof null` quirk)
- **Practical Exercise:**
  - *Prompt:* Create a hero profile snippet declaring a constant `heroName` (`"Nova"`), a mutable `heroLevel` (`1`), and a boolean `isOnline` (`true`), then build a template literal status message `"Hero Nova is at level 1"`.

### Quiz Plan (6 Questions)

1. **Q1.1** | `topicTag: "var-let-const"` | `difficulty: "easy"`
   - **Question:** Which keyword should you use for a variable whose binding will not be reassigned?
   - **Options:** `let`, `const`, `var`, `static`
   - **Correct Answer:** `const`

2. **Q1.2** | `topicTag: "primitive-types"` | `difficulty: "easy"`
   - **Question:** What is the data type of the value `false` in JavaScript?
   - **Options:** `string`, `number`, `boolean`, `undefined`
   - **Correct Answer:** `boolean`

3. **Q1.3** | `topicTag: "template-literals"` | `difficulty: "medium"`
   - **Question:** Given `const xp = 50;`, what does `` `XP: ${xp + 10}` `` evaluate to?
   - **Options:** `"XP: 5010"`, `"XP: 60"`, `"XP: ${xp + 10}"`, `60`
   - **Correct Answer:** `"XP: 60"`

4. **Q1.4** | `topicTag: "undefined-vs-null"` | `difficulty: "medium"`
   - **Question:** What value does a declared `let score;` variable hold before any value is assigned to it?
   - **Options:** `null`, `0`, `undefined`, `NaN`
   - **Correct Answer:** `undefined`

5. **Q1.5** | `topicTag: "typeof-operator"` | `difficulty: "hard"`
   - **Question:** What does `typeof null` return in JavaScript?
   - **Options:** `"null"`, `"undefined"`, `"object"`, `"boolean"`
   - **Correct Answer:** `"object"`

6. **Q1.6** | `topicTag: "var-let-const"` | `difficulty: "hard"`
   - **Question:** What happens when you execute `const maxHp = 100; maxHp = 120;`?
   - **Options:** `maxHp` becomes `120`, It silently fails and stays `100`, It throws a `TypeError`, It throws a `SyntaxError`
   - **Correct Answer:** It throws a `TypeError`

---

## Mission 2: Operators & Conditionals

- **Title:** Operators & Conditionals
- **Objective:** Master arithmetic, strict vs loose equality, logical operators, and conditional branching (`if/else`, ternary, `switch`) to control program flow.
- **Unlock Condition:** Complete Mission 1 (`score >= 60%`).
- **XP Reward:** `150 XP`
- **Lesson Topics (4):**
  1. Arithmetic (`+`, `-`, `*`, `/`, `%`, `**`) and string concatenation pitfalls
  2. Strict equality (`===`, `!==`) vs loose equality (`==`, `!=`)
  3. Logical operators (`&&`, `||`, `!`) and truthy/falsy values
  4. `if / else if / else`, ternary (`? :`), and `switch` statements
- **Practical Exercise:**
  - *Prompt:* Write a conditional check using `score` (`0–100`) and `hasBonus` (`boolean`) that assigns `"Rank S"` if `score >= 90 && hasBonus`, `"Pass"` if `score >= 60`, and `"Retry"` otherwise.

### Quiz Plan (6 Questions)

1. **Q2.1** | `topicTag: "arithmetic-operators"` | `difficulty: "easy"`
   - **Question:** What is the result of `10 % 3` in JavaScript?
   - **Options:** `3`, `1`, `0`, `3.33`
   - **Correct Answer:** `1`

2. **Q2.2** | `topicTag: "conditionals"` | `difficulty: "easy"`
   - **Question:** Which statement executes if the `if` condition evaluates to `false` and no `else if` matches?
   - **Options:** `then`, `else`, `default`, `catch`
   - **Correct Answer:** `else`

3. **Q2.3** | `topicTag: "strict-equality"` | `difficulty: "medium"`
   - **Question:** What does `5 === "5"` evaluate to?
   - **Options:** `true`, `false`, `"5"`, `TypeError`
   - **Correct Answer:** `false`

4. **Q2.4** | `topicTag: "logical-operators"` | `difficulty: "medium"`
   - **Question:** Given `const level = 4; const hasKey = false;`, what does `level >= 3 && hasKey` evaluate to?
   - **Options:** `true`, `false`, `4`, `undefined`
   - **Correct Answer:** `false`

5. **Q2.5** | `topicTag: "truthy-falsy"` | `difficulty: "hard"`
   - **Question:** Which of the following values is **truthy** in JavaScript?
   - **Options:** `0`, `""`, `"false"`, `NaN`
   - **Correct Answer:** `"false"`

6. **Q2.6** | `topicTag: "logical-operators"` | `difficulty: "hard"`
   - **Question:** What does `"" || "Guest" && "Hero"` evaluate to?
   - **Options:** `""`, `"Guest"`, `"Hero"`, `true`
   - **Correct Answer:** `"Hero"`

---

## Mission 3: Functions

- **Title:** Functions
- **Objective:** Write reusable logic using function declarations, expressions, arrow functions, parameters with defaults, `return` values, and block/function scope.
- **Unlock Condition:** Complete Mission 2 (`score >= 60%`).
- **XP Reward:** `200 XP`
- **Lesson Topics (4):**
  1. Function declarations vs function expressions
  2. Parameters, arguments, and default parameter values
  3. Return values vs `undefined` (and `console.log` vs `return`)
  4. Arrow functions (`=>`) and implicit returns
  5. Function scope vs block scope
- **Practical Exercise:**
  - *Prompt:* Write an arrow function `calculateDamage(baseAttack, multiplier = 1.5)` that returns `Math.round(baseAttack * multiplier)`.

### Quiz Plan (6 Questions)

1. **Q3.1** | `topicTag: "function-basics"` | `difficulty: "easy"`
   - **Question:** What keyword sends a value back from a function to its caller?
   - **Options:** `output`, `yield`, `return`, `send`
   - **Correct Answer:** `return`

2. **Q3.2** | `topicTag: "arrow-functions"` | `difficulty: "easy"`
   - **Question:** Which syntax correctly defines a single-line arrow function that doubles `n`?
   - **Options:** `const double = (n) => n * 2;`, `const double = (n) -> n * 2;`, `arrow double(n) { n * 2 }`, `const double => (n) { return n * 2; }`
   - **Correct Answer:** `const double = (n) => n * 2;`

3. **Q3.3** | `topicTag: "default-parameters"` | `difficulty: "medium"`
   - **Question:** Given `function greet(name = "Player") { return "Hi " + name; }`, what does `greet()` return?
   - **Options:** `"Hi undefined"`, `"Hi Player"`, `"Hi null"`, `TypeError`
   - **Correct Answer:** `"Hi Player"`

4. **Q3.4** | `topicTag: "return-vs-log"` | `difficulty: "medium"`
   - **Question:** If a function runs `console.log(42);` without a `return` statement, what does calling `const x = myFn();` store in `x`?
   - **Options:** `42`, `null`, `undefined`, `0`
   - **Correct Answer:** `undefined`

5. **Q3.5** | `topicTag: "scope-hoisting"` | `difficulty: "hard"`
   - **Question:** Which statement is true about calling a function declaration vs a `const` arrow function expression before its line of definition?
   - **Options:** Both work identically due to hoisting, Neither can be called before definition, The function declaration works; the `const` arrow function throws a `ReferenceError`, The `const` arrow function returns `undefined` instead of throwing
   - **Correct Answer:** The function declaration works; the `const` arrow function throws a `ReferenceError`

6. **Q3.6** | `topicTag: "arrow-functions"` | `difficulty: "hard"`
   - **Question:** What does `const makeItem = (id) => ({ id: id });` return when called as `makeItem(7)`?
   - **Options:** `undefined`, `{ id: 7 }`, `SyntaxError`, `7`
   - **Correct Answer:** `{ id: 7 }`

---

## Mission 4: Arrays & Loops

- **Title:** Arrays & Loops
- **Objective:** Store ordered collections in arrays, iterate safely using `for`, `while`, and `for...of`, and transform data using essential array methods (`push`, `pop`, `map`, `filter`).
- **Unlock Condition:** Complete Mission 3 (`score >= 60%`).
- **XP Reward:** `250 XP`
- **Lesson Topics (5):**
  1. Creating arrays, zero-based indexing, and `.length`
  2. Mutating vs reading arrays (`push`, `pop`, `includes`, `indexOf`)
  3. `for` loops, `while` loops, and `break` / `continue`
  4. Iterating cleanly with `for...of`
  5. Transforming and filtering arrays with `.map()` and `.filter()`
- **Practical Exercise:**
  - *Prompt:* Given `const scores = [45, 82, 60, 91, 30];`, use `.filter()` to keep passing scores (`>= 60`) and `.map()` to add `+5` bonus points to each passing score.

### Quiz Plan (6 Questions)

1. **Q4.1** | `topicTag: "array-indexing"` | `difficulty: "easy"`
   - **Question:** Given `const tools = ["sword", "shield", "potion"];`, what is `tools[1]`?
   - **Options:** `"sword"`, `"shield"`, `"potion"`, `undefined`
   - **Correct Answer:** `"shield"`

2. **Q4.2** | `topicTag: "array-methods"` | `difficulty: "easy"`
   - **Question:** Which array method adds an element to the **end** of an array?
   - **Options:** `.shift()`, `.pop()`, `.push()`, `.slice()`
   - **Correct Answer:** `.push()`

3. **Q4.3** | `topicTag: "loop-control"` | `difficulty: "medium"`
   - **Question:** How many times does `for (let i = 0; i < 4; i++) { ... }` execute its loop body?
   - **Options:** `3`, `4`, `5`, `Infinite`
   - **Correct Answer:** `4`

4. **Q4.4** | `topicTag: "map-filter"` | `difficulty: "medium"`
   - **Question:** What does `[1, 2, 3, 4].filter(n => n % 2 === 0)` return?
   - **Options:** `[1, 3]`, `[2, 4]`, `[false, true, false, true]`, `2`
   - **Correct Answer:** `[2, 4]`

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

6. **Q4.6** | `topicTag: "map-filter"` | `difficulty: "hard"`
   - **Question:** What is the key difference between `.forEach()` and `.map()`?
   - **Options:** `.map()` mutates the original array; `.forEach()` does not, `.map()` returns a new array of transformed values; `.forEach()` returns `undefined`, `.forEach()` can use `break`; `.map()` cannot, There is no difference
   - **Correct Answer:** `.map()` returns a new array of transformed values; `.forEach()` returns `undefined`

---

## Mission 5: Objects & Closures (Intro)

- **Title:** Objects & Closures (Intro)
- **Objective:** Model structured entities with JavaScript objects and methods, destructure properties, and understand how closures preserve access to outer lexical scope.
- **Unlock Condition:** Complete Mission 4 (`score >= 60%`).
- **XP Reward:** `300 XP`
- **Lesson Topics (4):**
  1. Object literals, dot vs bracket notation, and updating properties
  2. Object methods and the basic role of `this`
  3. Object destructuring (`const { name, xp } = hero`)
  4. Lexical scope and intro to closures (functions remembering outer variables)
- **Practical Exercise:**
  - *Prompt:* Write a `createXpCounter(startXp)` function that returns an inner function `addXp(amount)` which adds `amount` to `startXp` and returns the updated total, demonstrating private state via closure.

### Quiz Plan (6 Questions)

1. **Q5.1** | `topicTag: "object-properties"` | `difficulty: "easy"`
   - **Question:** Given `const hero = { name: "Kael", level: 2 };`, which expression accesses `"Kael"`?
   - **Options:** `hero(name)`, `hero.name`, `hero->name`, `hero[0]`
   - **Correct Answer:** `hero.name`

2. **Q5.2** | `topicTag: "destructuring"` | `difficulty: "easy"`
   - **Question:** Given `const quest = { title: "Loops", xp: 250 };`, what does `const { xp } = quest;` assign to `xp`?
   - **Options:** `{ xp: 250 }`, `"Loops"`, `250`, `undefined`
   - **Correct Answer:** `250`

3. **Q5.3** | `topicTag: "object-properties"` | `difficulty: "medium"`
   - **Question:** Given `const key = "rank"; const user = { rank: "Gold" };`, how do you access `"Gold"` dynamically using `key`?
   - **Options:** `user.key`, `user[key]`, `user["key"]`, `user::key`
   - **Correct Answer:** `user[key]`

4. **Q5.4** | `topicTag: "closures"` | `difficulty: "medium"`
   - **Question:** What is a closure in JavaScript?
   - **Options:** A syntax error when a `{` brace is missing, A function bundled with references to its surrounding lexical environment, A method that immediately deletes local variables, A special class constructor
   - **Correct Answer:** A function bundled with references to its surrounding lexical environment

5. **Q5.5** | `topicTag: "closures"` | `difficulty: "hard"`
   - **Question:** What does this code output?
     ```js
     function makeMultiplier(factor) {
       return (n) => n * factor;
     }
     const triple = makeMultiplier(3);
     console.log(triple(4));
     ```
   - **Options:** `7`, `12`, `undefined`, `ReferenceError`
   - **Correct Answer:** `12`

6. **Q5.6** | `topicTag: "object-methods-this"` | `difficulty: "hard"`
   - **Question:** Given `const bot = { tag: "AI", speak() { return this.tag; } };`, what does `bot.speak()` return?
   - **Options:** `undefined`, `"bot"`, `"AI"`, `TypeError`
   - **Correct Answer:** `"AI"`
