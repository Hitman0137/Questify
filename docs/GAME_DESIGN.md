# Questify — Game Design & Pixel Art Style Bible

## 1. Vision
Questify is a **pixel-art action-coding game**, not a traditional learning platform. **Code is the weapon**, and **every quest is a battle**. Mechanics stay fast, tactile, and deterministic while teaching real JavaScript fundamentals.

---

## 2. Existing Data Reused (No Duplication)
- `Mission.lessonSections` → **skippable guide cards** shown before/during a quest.
- `Mission.exercise` → **free-typing quest** (requires a new `exercise.tests` field with deterministic test cases).
- Existing **multiple-choice quizzes** (`Question`) → battle mode for worlds that do not have code tests yet (Worlds 2–5).
- **Strict sequential unlock rule** (`computeUnlockState` / `UserProgress`) stays unchanged and server-enforced.
- **Lives** are **not** stored on `User`; they live in a new **server-side battle session**.
- `User.xp`, `User.level`, `User.streak`, and `User.trophies` are reused as the canonical player progression fields.

---

## 3. Quest Flow
- **Progression inside a quest:** `Guide cards → Fill-in-the-blank → Free typing`.
- **Guide tracking:** The guide is skippable, but completion/skip state is tracked server-side. If a learner who skipped the guide loses a life or is defeated, the game recommends the exact guide cards for that concept again.
- **Scholar bonus:** Completing the guide cards awards a small server-side `"Scholar bonus"` XP reward.
- **Tutorial language:** English by default; a Hinglish option will be decided before Day 22.

---

## 4. Combat Loop
- **Run vs. Attack:** **Run** (local sandbox test) is free. A wrong **Attack** (submit) costs **1 life**.
- **Lives & failure:** Heroes start each quest/boss round with **3 lives**. Losing all 3 lives restarts **only that quest or boss round**; earlier quests keep their completion and XP.
- **Reward phase:** After a correct answer, a short **mouse-shooting reward phase** plays out the attack visually (the skill tested is coding, not mouse aim).

Hits are decided by the server's outcome; the client animates a hit (bullet reaches the hurtbox) or a deflect (no damage, life lost). Projectiles carry a direction vector so the mouse-shooting reward phase can reuse them.

---

## 5. XP, Stars & Special Ability (Server-Side Only)
- **XP formula:** `base × accuracy × capped_speed_bonus − hint_cost` (computed strictly on the server). Time only grants a capped bonus, never a penalty. Replaying completed quests yields diminishing XP.
- **Mastery stars:** `1–3` stars per quest, tracked separately from XP. World 1's special ability (**Semicolon Barrage**) is a 5-bullet barrage; a failed special never costs a life.
- **Special ability (meter):**
  - Gains `+1` per correct Attack (`+2` if no hint was used). **Run** never fills the meter. A wrong Attack breaks the streak and removes `1` point.
  - When full, the learner can fire the hero's **Special**, which presents **one easy question** about the current quest's concept (World 1: one-line code or fill-in-the-blank; Worlds 2–5: multiple choice).
  - **Correct:** big hit (`3x` damage or clears the current wave) plus small bonus XP.
  - **Wrong:** meter resets, **no life is lost**.
  - Works in boss phases too, though the boss can only be defeated by the final combo code.
  - Meter value, question selection, and answer verification live strictly in the **server-side battle session**; the client cannot set them.
  - Each hero has a named special and reuses its `ULTIMATE` animation plus code particles.
  - Questions need a `"easy"` difficulty tag (Day 19 exposes it if present in data; otherwise Day 25 adds it).

---

## 6. Boss Battles & AI Mentor
- **Structure:** **3 phases** mixing earlier quests' concepts (weaker concepts weighted higher via the Day 18 adaptive scorer and Day 19 recommendations), followed by a **final combo code** challenge using all concepts from the world.
- **Taunts:** Pre-written text keyed by battle events (`wrong_attack`, `hero_low_health`, `boss_low_health`, `hero_wins`), never live LLM output.
- **AI Guide as in-game mentor:** Offers a targeted hint after 2 lost lives (costs XP) and a weak-concept recap after a boss defeat.

---

## 7. Worlds, Heroes, Bosses & Concept-to-Weapon
Display names below apply to the game UI layer only; existing database mission titles remain untouched. One hero unlocks after each boss falls; every hero has a **chibi** silhouette (head ~1/3 of body height) and one signature visual feature.

| World | Display Environment | Hero (Signature Feature) | Boss | Enemies |
| --- | --- | --- | --- | --- |
| **W1 Foundations** | Glitch Outpost | **Sgt. Byte** (gun; helmet visor is a tiny screen with a changing emoji face) | Syntax Golem | NaN Slime, Typo Bug |
| **W2 Functions & Data** | Arcane Library | **Lexi the Page-Witch** (open-book hat, quill staff, floating companion `"Tome"`) | Scope Wraith | Ink Sprite, Closure Familiar |
| **W3 Modern JS (Classes)** | Armor Keep | **Sir Extend** (sword, armour built of snapped-together blocks) | Inheritance Lord | Loop Imp, Off-by-one Skeleton |
| **W4 Async JS** | Storm Shrine | **Ronin Async** (blade, hourglass hat, loading-spinner ring; timing = async) | Callback Hydra | Promise Wisp, Timer Sprite |
| **W5 Browser JS** | Elemental Tree Temple | **Sage Nimbus** (three orbiting orbs: water, earth, thunder) | Bubbling Behemoth | Click Sprout, Listener Moth |
| **W6 (New, Backlog)** | The Overflow | **The Almighty** (wears items of all earlier heroes) | Stack Overflow Titan | Corrupted palette swaps of earlier worlds (moody, no gore) |

**Concept-to-Weapon Mapping:**
- `variables` = ammo
- `if/else` = shield
- `loops` = rapid fire
- `functions` = spells
- `arrays` = magazine
- `objects` = hero stats
- `async` = charge attack

Specials (proposed names, final names decided with the art): W1 Semicolon Barrage; W2 Page Storm; W3 Override Slash; W4 Await Strike; W5 Element Surge; W6 Root Access. Each reuses the hero's ULTIMATE animation plus code particles.

---

## 8. Security
- **Code sandbox:** Learner code executes **only** in a browser sandbox (Web Worker or sandboxed iframe) with a strict time limit and is judged by test results; **never** executed on the Node or Python server.
- **Server authority:** XP, lives, special meter, and timing bonuses are computed and persisted server-side.
- **Route & token safety:** Page transitions never bypass route guards or permissions; `AI_INTERNAL_TOKEN` never reaches the browser.

---

## 9. Pixel Art Style Bible
- **Canvas & scaling:** Internal resolution **`480×270`** with integer scaling and `image-rendering: pixelated`. Custom `<canvas>` layer with **no new npm package** unless Day 20 justifies one in writing.
- **Proportions & style:** Hero `~64 px`, boss `~128 px`, enemy `32–48 px`; `1 px` dark outline; master palette `~32` colors + `16` per world; top-left lighting; no anti-aliasing, gradients, or blur; `8–12 fps` animation; whole-pixel movement and screen shake; `1–2 px` square particles; no sprite rotation. Existing fonts: `Pixelify Sans` and `Silkscreen`.
- **Frame sizes & pivots:**
  - Hero: `96×96` (`pivot x=48, y=90`)
  - Boss: `192×192` (`pivot x=96, y=184`)
  - Enemy: `64×64` (`pivot x=32, y=60`)
  - Ground/horizon line: `y=200` across all `480×270` layers.
  - Backgrounds: `far`, `mid`, `near` parallax layers + `32×32` ground tile + `2` looping ambient elements.
- **Animation frame counts:**
  - Hero: `idle 4 / run 6 / attack 4 / ultimate 6 / hurt 2 / die 5`
  - Boss: `idle 4 / attack 5 / hurt 2 / die 6 / taunt 4`
  - Enemy: `idle 4 / attack 4 / hurt 2 / die 4`
  - Muzzle flash, smoke, sparks, dust, and shockwaves are rendered as code particles.
- **World 1 Palette (16 colors):**
  `#1B1F1A` (outline), `#2F3A25` (dark olive), `#4F5E32` (olive), `#7C8C4A` (light olive), `#C9B77A` (sand), `#EFE6C0` (cream), `#E8742A` (orange), `#F5A04A` (light orange), `#A8481B` (dark orange), `#3A4048` (steel dark), `#6B7480` (steel), `#A5AEB8` (steel light), `#E0A97A` (skin), `#B87C55` (skin shade), `#5FD3E8` (visor cyan), `#FFFFFF` (white).

Actual World 1 asset sizes and frame counts are read from `client/public/assets/manifest/*.json` (see `docs/ART_STYLE.md`); the sizes above are nominal.

---

## 10. Page Transition Spec (Hyperspace Warp)
The warp is the one deliberate exception to the pixel-art style: it is a smooth, full-viewport effect; all game scenes stay pixel art.
- **Routes & canvas:** Plays between major transitions (`login → dashboard`, `world map → arena`, `arena → boss`) on a full-screen `100vw × 100dvh` anti-aliased `<canvas>` scaled by `devicePixelRatio` (capped at `2`), with resize and orientation handling (no video).
- **Visuals:** Deep space `#070B16` with a slow low-contrast nebula (`#0B1E4A`, `#12306E`), up to `240` depth-projected outward star streaks with round caps (`#FFFFFF` white, `#BFE3FF` ice blue, `#3B8BFF` strong blue, `#FFF6C8` very light yellow), a smaller soft radial centre core (`0.55×` radius, white to ice blue, monotonic growth), and a single smooth arrival flash (`#FFFFFF` / `#FFFCEB`, peak opacity `<= 0.92`, rise `>= 150 ms`, fall `>= 250 ms`, once per transition, none in reduced motion).
- **Boss variant:** Total `1.7 s` (`2.5 s` loading cap, `0.2 s` fade under `prefers-reduced-motion`, no white flash layer). Uses the same outward warp as the normal variant in Phase 1 (`0–1000 ms`, centre core dimmed `750–1000 ms`, starfield fading `1000–1300 ms`) with an environment colour shift in linear RGB from space blue to toxic green (`#2F4A1E`, `#6FA030`) and amber (`#C98A1E`) over `200–1200 ms` (streaks tinted up to `35%` toward `#E8F5B0`), a faint flat-top hexagonal honeycomb barrier (`700–1700 ms`, up to `90` cells, `alpha <= 0.22`), a dark centre hexagon (`#05060A`, `800–1300 ms`, `7%` min dimension) with a multi-pass warm-white/amber glowing rim, `6` deterministic growing cracks (`1000–1350 ms`, `1` branch each), outward honeycomb shatter (`1250–1700 ms`), and a hexagonal `destination-out` opening (`1300–1700 ms`, rim fading `1500–1700 ms`) revealing the destination page underneath.
- **Timing & accessibility:** `1.2–1.8 s` (default `1.4 s`: `0.15 s` warp-in fade, `0.85 s` `t^3.5` ease-in warp, `0.4 s` ease-out reveal), extended up to a hard cap of `2.5 s` only while data loads. No strobing; exactly one smooth arrival flash per transition; `prefers-reduced-motion` falls back to a short `0.2 s` fade.
- **Security:** Purely visual; route guards and server permissions decide the destination and are never bypassed.

---

## 11. Asset Pipeline
1. **Stage 1 (Placeholders):** Colored/labelled placeholder sprites matching exact final file names and dimensions (Section 9).
2. **Stage 2 (Licence-checked packs):** Record every external pack's source URL and licence in `SOURCES.md`.
3. **Stage 3 (Custom art):** Custom pixel art for **World 1 only** during the 30-day roadmap. AI image tools are for concept art only; final sprites are cleaned and palette-snapped in a pixel editor.
- **IP rule:** No copyrighted characters, names, or designs from any franchise; no frames from any film or video.

---

## 12. Scope
- **In 30-day scope:** **World 1** as the complete code-mode vertical slice; **Worlds 2–5** on the same engine in multiple-choice mode.
- **Backlog:** Everything else (multiplayer duels, leaderboard, admin UI, World 6 content, code-mode tests for Worlds 2–5, custom art beyond World 1).

---

## 13. Roadmap Changes (Old Days 19–30 → New Plan)

| Old Day | Old Focus | New Day / Status | Notes |
| --- | --- | --- | --- |
| 19 | Recommendations | **Day 19** (extended) | Kept + expose weak-concept weights & optional `easy` filter |
| 20 | XP, Levels & Achievements (Trophies) | **Day 25** | Moved after Battle Screen; combined with mastery stars & Special meter |
| 21 | Connect AI with MERN Backend | **Day 21** (expanded) | Bridges adaptive difficulty, hints, mistake analysis & recommendations |
| 22 | Progress Dashboard & Recharts (Hero HQ) | **Day 28** | Combined with Profile Page (lightweight Hero HQ + Profile) |
| 23 | Profile Page | **Day 28** | Merged into Day 28 |
| 24 | Socket.IO & Challenge Rooms | **Backlog** | Deferred to Backlog after Day 30 |
| 25 | Timed Quizzes & Real-Time Answers | **Backlog** | Deferred to Backlog after Day 30 |
| 26 | Live Scores & Leaderboard (Arena Rankings) | **Backlog** | Deferred to Backlog after Day 30 |
| 27 | Admin Module | **Backlog** | Deferred to Backlog (along with removing `/api/admin/ping`) |
| 28 | Testing & Deployment | **Day 29** | Shifted to Day 29 (includes rate limiting & abuse audit) |
| 29 | Responsive UI, Bugs & Docs | **Day 30** | Merged with Final Testing, README & Demo |
| 30 | Final Testing, README & Presentation | **Day 30** | Merged into Day 30 |
