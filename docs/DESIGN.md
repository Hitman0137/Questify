# Questify — Stitch Design Tokens & Direction Check

> **Stitch Project:** `Questify Gamified Learning Platform` (`projects/1637169791315975776`)
> **Design System Asset:** `Questify — Design System` (`assets/canvas_node_node_15759411352591557235`)
> **Reference Direction:** [DESIGN_DIRECTION.md](./DESIGN_DIRECTION.md)

---

## 1. Stitch Screen Inventory & Coverage Report

All **6 of 6** core pages exist in the Stitch project (`0 missing`):

| # | Stitch Screen Title | Resource Name | Dimensions | Device | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | `1. Login` | `projects/1637169791315975776/screens/node_4667262268354253236` | `1280 × 1024` | `DESKTOP` | Exists in Stitch |
| 2 | `2. Register` | `projects/1637169791315975776/screens/node_7615143325780183837` | `1280 × 1024` | `DESKTOP` | Exists in Stitch |
| 3 | `3. Dashboard` | `projects/1637169791315975776/screens/node_1355315204006286747` | `1280 × 1182` | `DESKTOP` | Exists in Stitch |
| 4 | `4. Learning Paths` | `projects/1637169791315975776/screens/node_14985123897051440639` | `1280 × 1024` | `DESKTOP` | Exists in Stitch |
| 5 | `5. Mission Detail` | `projects/1637169791315975776/screens/node_4576575872584401581` | `1280 × 1024` | `DESKTOP` | Exists in Stitch |
| 6 | `6. AI Assistant` | `projects/1637169791315975776/screens/node_12283752054661581894` | `1280 × 1024` | `DESKTOP` | Exists in Stitch |

### Missing Pages Summary
- **Core 6 pages:** None missing — all 6 exist in Stitch (`Login`, `Register`, `Dashboard`, `Learning Paths`, `Mission Detail`, `AI Assistant`).
- **Additional v1 screens from Requirements (not yet in Stitch):** Standalone `Arena Rankings` (Leaderboard), `Peer Challenge Room`, and `Admin Mission Management` screens are not yet created in Stitch.

---

## 2. Game UI Name Mapping

Per [DESIGN_DIRECTION.md](./DESIGN_DIRECTION.md), these game-themed names apply to the **UI layer only** (database models and API routes remain domain-standard):

| Game UI Term | Standard Concept | Mapped Stitch Screen / Element |
| --- | --- | --- |
| **Hero HQ** | Dashboard | `3. Dashboard` (`node_1355315204006286747`) |
| **World Map** | Learning Path | `4. Learning Paths` (`node_14985123897051440639`) |
| **Quest** | Mission | Mission/Stage cards inside `4. Learning Paths` & `3. Dashboard` |
| **Quest Arena** | Mission Detail | `5. Mission Detail` (`node_4576575872584401581`) |
| **Boss Battle** | Quiz | Right-hand Checkpoint / Quiz panel inside `5. Mission Detail` |
| **Trophies** | Achievements | Partially represented as `Superhero Sticker Vault` in `3. Dashboard` & `Hero Sticker Loot Drop!` in `5. Mission Detail` |
| **Arena Rankings** | Leaderboard | *Missing in Stitch* (`3. Dashboard` shows a 7-day `Arcade Scoreboard` XP chart instead of ranked players) |
| **AI Guide** | AI Assistant | `6. AI Assistant` (`node_12283752054661581894`, currently labeled `Byte • AI Companion` / `AI Assistant`) |

---

## 3. Extracted Stitch Design Tokens

### 3.1 Color Palette (Dark Default + Light Mode)

#### Dark Mode (Default — `html.dark` — Black Arcade Theme)
| Token | Hex | Usage |
| --- | --- | --- |
| `dark-background` / `dark-surface` | `#000000` | Pure black app canvas (with subtle `32px` neutral/dim-cyan `.arcade-grid` overlay) |
| `dark-surface-container-lowest` | `#05070A` | Code block backgrounds, avatar containers |
| `dark-surface-container-low` | `#0A0E17` | Input fields, subtle floating chips, locked cards |
| `dark-surface-container` | `#0F1521` | Floating cards and panels |
| `dark-surface-container-high` | `#161F30` | Elevated/hero floating cards, hover states |
| `dark-surface-container-highest` | `#1E293B` | Progress bar tracks, disabled controls |
| `dark-surface-bright` | `#263349` | Bright elevated surface |
| `dark-on-background` / `dark-on-surface` | `#E8F0FE` | Primary text (high contrast on `#000000`) |
| `dark-on-surface-variant` | `#CBD5E1` | Secondary/supporting text |
| `dark-outline` | `#8D90A0` | Muted labels, placeholders, comments |
| `dark-outline-variant` | `#434655` | Card & navbar hairline/2px borders |
| `dark-primary` | `#B4C5FF` | Active link text, button bottom border accent |
| `dark-primary-container` | `#2563EB` | Primary CTA fill, active XP bar fill, user chat bubbles |
| `dark-on-primary` | `#002A78` | Text on `dark-primary` |
| `dark-on-primary-container` | `#EEEFFF` | Text on `dark-primary-container` |
| `dark-secondary` | `#4EDEA3` | Quest Emerald — completed states, inline code highlights, online dot |
| `dark-secondary-container` | `#00A572` | Completed status badges, check circles |
| `dark-on-secondary` / `dark-on-secondary-container` | `#003824` / `#002114` | Text/icons on emerald badges |
| `dark-tertiary` | `#FFB95F` | XP Gold — XP loot counters, streaks, hint accents, trophy borders |
| `dark-tertiary-container` | `#996100` | Level badge (`Lv. 7`), boss badge container |
| `dark-on-tertiary` / `dark-on-tertiary-container` | `#472A00` / `#FFEEDD` | Text on gold containers |
| `dark-error` / `dark-error-container` | `#FFB3AD` / `#930013` | Error text & error containers |
| `dark-on-error` / `dark-on-error-container` | `#68000A` / `#FFDAD7` | Contrast text on error surfaces |

#### Light Mode Equivalents
- `light-background` / `light-surface`: `#F8F9FF`, `light-surface-container`: `#E5EEFF`, `light-surface-container-high`: `#DCE9FF`, `light-surface-container-lowest`: `#FFFFFF`
- `light-on-surface`: `#0B1C30`, `light-on-surface-variant`: `#434655`, `light-outline-variant`: `#C3C6D7`
- `light-primary`: `#004AC6`, `light-primary-container`: `#2563EB`, `light-secondary`: `#006C49`, `light-secondary-container`: `#6CF8BB`, `light-tertiary`: `#784B00`, `light-tertiary-container`: `#996100`, `light-error`: `#B91A24`

### 3.2 Typography
| Token | Font Family | Size | Line Height | Weight | Letter Spacing |
| --- | --- | --- | --- | --- | --- |
| `display-lg` | `Pixelify Sans` | `40px` | `48px` | `700` | `-0.5px` |
| `display-lg-mobile` | `Pixelify Sans` | `30px` | `36px` | `700` | `-0.25px` |
| `headline-lg` | `Pixelify Sans` | `32px` | `40px` | `700` | `-0.25px` |
| `headline-md` | `Pixelify Sans` | `24px` | `32px` | `700` | `-0.2px` |
| `headline-sm` | `Pixelify Sans` | `20px` | `28px` | `700` | `0px` |
| `title-lg` | `Pixelify Sans` | `18px` | `26px` | `600` | `0px` |
| `title-md` | `Pixelify Sans` | `16px` | `24px` | `600` | `0px` |
| `body-lg` | `Pixelify Sans` | `16px` | `24px` | `400` | `0px` |
| `body-md` | `Pixelify Sans` | `14px` | `22px` | `400` | `0px` |
| `label-lg` | `Silkscreen` | `13px` | `20px` | `400` | `0px` |
| `label-md` | `Silkscreen` | `12px` | `16px` | `400` | `0px` |
| `label-sm` | `Silkscreen` | `12px` | `14px` | `400` | `0px` |
| `code-md` | `Spline Sans Mono` | `13px` | `20px` | `400` | `0px` |

> **Typography note:** Stitch currently applies `Pixelify Sans` to `body-lg` and `body-md` as well as headlines. Per `DESIGN_DIRECTION.md`, long lesson copy and AI explanations should use a clean readable sans-serif body font (e.g., `Inter` or `Plus Jakarta Sans`) while keeping `Pixelify Sans` / `Silkscreen` for game headings, badges, and HUD counters, and `Spline Sans Mono` for code blocks.

### 3.3 Spacing & Layout
- **Container:** `max-w-7xl` (`1280px`) centered with `64px` (`h-16`) sticky top HUD navbar.
- **Scale:**
  - `gutter-xs`: `4px`
  - `gutter-sm`: `8px`
  - `gutter-md`: `16px`
  - `gutter-lg`: `24px`
  - `gutter-xl`: `32px`
  - `section`: `48px`
  - `page-margin`: `24px`

### 3.4 Border Radius
- `sm`: `6px` (code chips, small tabs)
- `DEFAULT`: `10px`
- `md`: `12px` (buttons, inputs, code containers)
- `lg`: `16px` (cards, auth panels, chat container)
- `xl`: `24px`
- `full`: `9999px` (XP bars, level pills, status badges, avatars)

### 3.5 Motion & Transitions
- `state-change`: `120ms`, `0ms` delay, `ease-out`
- `surface-enter`: `250ms`, `0ms` delay, `cubic-bezier(0.2, 0, 0, 1)`
- `surface-exit`: `150ms`, `0ms` delay, `cubic-bezier(0.3, 0, 1, 1)`

### 3.6 Component Styles Observed in Stitch
- **Buttons:** Primary (`bg-dark-primary-container`, `border-b-4 border-dark-primary`, `rounded-md`, `font-label text-label-lg`), Secondary (`bg-dark-surface-container-high`, `border-2 border-dark-outline-variant`), Disabled (`bg-dark-surface-container-highest`, `cursor-not-allowed`).
- **Cards:** `rounded-lg`, `p-gutter-lg` or `p-gutter-xl`, `border-2` (`border-dark-outline-variant` standard, `border-dark-primary` active, `border-dark-secondary` completed, `border-dark-tertiary` boss/reward), tonal background gradient `from-dark-surface-container-high to-dark-surface-container` on hero/active cards.
- **Badges:** `rounded-full`, `font-label`, `tabular-nums` (`Lv. 7` in gold `tertiary-container`, `Cleared` in emerald `secondary-container`, `Active Quest` in `primary-container`).
- **Inputs:** `rounded-md`, `bg-dark-surface-container-low`, `border-2 border-dark-outline-variant`, focus ring `ring-1 ring-dark-primary`.
- **Code Blocks:** `bg-dark-surface-container-lowest`, `border-2 border-dark-outline-variant`, macOS-style 3-dot file header bar with `Copy` button, `font-code text-code-md`.

---

## 4. Direction Check (Stitch Screens vs. `DESIGN_DIRECTION.md`)

Overall, the Stitch project introduces playful pixel sprites, `.arcade-grid`, `Pixelify Sans`/`Silkscreen` fonts, and chunky `border-b-4` buttons, **but all 6 screens currently lean partway toward a standard learning / SaaS web app** in navigation labels, missing game-battle mechanics, and subdued corporate-blue borders.

### Global Checks Across All Screens
- **Navbar wording:** Uses `Dashboard`, `Learning Paths`, `AI Assistant`, `Profile` instead of `Hero HQ`, `World Map`, `AI Guide`, `Arena Rankings`.
- **Body readability:** Uses `Pixelify Sans` on `body-md` / `body-lg` lesson paragraphs and chat messages instead of a crisp readable sans-serif body font.
- **Neon Arcade / Cyber-RPG punch:** Uses flat Cobalt Blue (`#2563EB`) and muted slate borders (`#434655`) without neon cyan/magenta/emerald glow accents.

### Screen-by-Screen Check

#### 1. `1. Login` (`node_4667262268354253236`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Displays the full authenticated app navbar (`Dashboard`, `Learning Paths`, `AI Assistant`, `Lv. 0 / 0 XP`) on an unauthenticated login screen.
  - Includes a standard SaaS `"or / Continue with GitHub"` OAuth divider (OAuth is out of scope per `REQUIREMENTS.md`), `"Keep session active for 14 days"` checkbox, `"Forgot key?"` link, and pre-filled student email (`maya@university.edu`).
- **What should change in Stitch:**
  - Replace the full nav bar with a minimal Questify Arcade Gate header.
  - Remove the out-of-scope GitHub OAuth button and SaaS boilerplate.
  - Add neon cyber-RPG frame glow around the Login card and match `WIREFRAMES.md` error/loading states.

#### 2. `2. Register` (`node_7615143325780183837`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Also renders the full authenticated top navbar (`Dashboard`, `Learning Paths`, `AI Assistant`, `Lv. 0`).
  - Includes an out-of-scope `"Sign up with GitHub"` SaaS button and lacks a **Confirm Password** field (`WIREFRAMES.md`).
- **What should change in Stitch:**
  - Swap the full navbar for the minimal Arcade Gate header.
  - Remove GitHub OAuth and add the Confirm Password input.
  - Give the starter-class cards (`Rookie` / `Ranger`) stronger cyber-RPG visual icons and neon active-selection glow.

#### 3. `3. Dashboard` (`node_1355315204006286747`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Navbar says `Dashboard` / `Learning Paths` / `AI Assistant` instead of `Hero HQ` / `World Map` / `AI Guide`.
  - Uses a standard static 7-day bar chart (`Arcade Scoreboard`) and generic `Side Quests` links, while **missing** core MVP widgets: **Weak Topics Radar**, **AI Guide Recommendations**, and **Arena Rankings** (Leaderboard top 3).
  - Labels achievements as `Superhero Sticker Vault` (`Spark Recruit`, `Volt Guardian`, `Apex Titan`) rather than **Trophies**, and uses muted slate card borders.
- **What should change in Stitch:**
  - Rename screen/nav to **Hero HQ** and rename Sticker Vault to **Trophies**.
  - Add **AI Guide Recommendations** and **Weak Topics Radar** cards, plus a live **Arena Rankings** preview widget.
  - Add neon arcade border accents and glowing XP bar fills.

#### 4. `4. Learning Paths` (`node_14985123897051440639`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Uses `"Learning Paths"` in the nav and renders a standard SaaS 3-column filterable card grid (`All Stages`, `Playable`, `Cleared`) with `md:grid-cols-2 lg:grid-cols-3`, rather than an interconnected **World Map**.
  - Stage topics (`Variables, Scope & Hoisting`, `Array Methods & Immutability`, `Closures & Lexical Scope`, `Async/Await & Fetch API`, `Event Loop & Microtasks`) do **not** match our 5 baseline quests in [MISSIONS.md](./MISSIONS.md) (*Variables & Data Types*, *Operators & Conditionals*, *Functions*, *Arrays & Loops*, *Objects & Closures*).
- **What should change in Stitch:**
  - Rename to **World Map** and lay out the 5 Quests along a visually connected map/trail rather than a flat SaaS card grid.
  - Update the 5 Quest titles, XP rewards, and descriptions to match [MISSIONS.md](./MISSIONS.md).
  - Emphasize locked vs. active vs. cleared quests with distinct cyber-RPG node states.

#### 5. `5. Mission Detail` (`node_4576575872584401581`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Structurally reads like a standard two-column coding tutorial + radio-button quiz (`Checkpoint • Wave 2 of 3`), without separate **Briefing & Lessons**, **Practice Exercise**, and **Boss Battle** tabs.
  - **Missing Boss Battle mechanics:** no **Boss HP bar**, no **Battle Timer**, no **difficulty tag** (`easy` / `medium` / `hard` for adaptive learning), and no combo/shield HUD.
  - Uses `Pixelify Sans` for multi-sentence lesson prose, reducing reading comfort on longer explanations.
- **What should change in Stitch:**
  - Frame the workspace as **Quest Arena** with mode tabs (`Lessons`, `Practice Exercise`, `Boss Battle`).
  - Add **Boss HP Bar**, **Battle Timer**, **Adaptive Difficulty Badge**, and celebratory hit/level-up feedback to the Boss Battle panel.
  - Switch lesson body text to a clean sans-serif font while keeping arcade display/label fonts for HUD and headings.

#### 6. `6. AI Assistant` (`node_12283752054661581894`)
- **Matches game direction?** `Partly`
- **What looks like a normal learning / corporate website:**
  - Uses a conventional two-column SaaS chat layout (`Active Quest Link` sidebar + message bubbles) and `"AI Assistant"` in the navbar instead of **AI Guide**.
  - `Byte` only appears as a small Material icon (`smart_toy`) rather than an illustrated cyber-RPG **AI Guide** character portrait.
  - Missing a **Weak Topics Focus** section connected to `QuizAttempts` analytics, and `Quick Spells` omits the required demo prompt (`"Explain JavaScript closures with an example."`).
  - Uses `Pixelify Sans` in chat explanations instead of a readable sans-serif body font.
- **What should change in Stitch:**
  - Rename to **AI Guide** and feature a dedicated cyber-RPG character avatar/portrait card for `Byte`.
  - Add **Focus on Weak Topics** shortcuts and include `"Explain JavaScript closures with an example."` in Quick Spells.
  - Use a clean readable sans-serif body font for AI responses while keeping `Spline Sans Mono` for JavaScript code blocks.
