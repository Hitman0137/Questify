# Questify — Art Style & World 1 Asset Reference

This document summarizes the pixel-art rules from [GAME_DESIGN.md](GAME_DESIGN.md) (Section 9) and records the **actual** World 1 asset metrics read at runtime from `client/public/assets/manifest/*.json`. The sizes in `GAME_DESIGN.md` Section 9 are nominal; the sidecar JSON files are the source of truth.

## Stage & Ground Rules
- **Internal resolution:** `480×270`, integer-scaled (`image-rendering: pixelated`), whole-pixel coordinates only.
- **Walking line:** `y = 200` across all `480×270` layers. Character pivots sit on `y = 200`, placing each sprite's lowest opaque row at `y = 199` directly on top of the ground band's `y = 200` outline row.
- **Backgrounds (World 1):**
  - `backgrounds/bg_w1_far.png` (`480×270`, opaque, shifted up `56 px` with `3 px` dark contact strip at `y = 197..199`)
  - `backgrounds/bg_w1_mid.png` (`480×270`, transparent)
  - `backgrounds/bg_w1_near.png` (`480×270`, transparent)
  - `backgrounds/bg_w1_ground.png` (`480×70`, opaque ground band at `y = 200..269`)
  - `backgrounds/tile_w1_ground.png` (`32×32`, horizontally tileable ground tile with period `32 px`)

## World 1 Palette (`client/public/assets/palettes/w1.json`)
`#1B1F1A` (outline), `#2F3A25` (dark_olive), `#4F5E32` (olive), `#7C8C4A` (light_olive), `#C9B77A` (sand), `#EFE6C0` (cream), `#E8742A` (orange), `#F5A04A` (light_orange), `#A8481B` (dark_orange), `#3A4048` (steel_dark), `#6B7480` (steel), `#A5AEB8` (steel_light), `#E0A97A` (skin), `#B87C55` (skin_shade), `#5FD3E8` (visor_cyan), `#FFFFFF` (white).
*(Heart UI may also use `#D9344A`, `#8E1F34`, `#FF8FA3`.)*

## World 1 Character Sheets (from Sidecar JSON)
All four character sheets currently have `layoutStatus: "UNVERIFIED"` and `fps: 10`.

| Asset | Cell Size | Frames | Pivot `(x, y)` | Animations |
| :--- | :--- | :--- | :--- | :--- |
| `heroes/hero_w1_sergeant.png` | `80×112` | 25 | `(40, 106)` | `idle` 4, `run` 5, `attack` 4, `ultimate` 5, `hurt` 2, `die` 5 |
| `bosses/boss_w1_syntax_golem.png` | `112×112` | 13 | `(56, 106)` | `idle` 3, `attack` 2, `hurt` 2, `die` 3, `taunt` 3 |
| `enemies/enemy_w1_nan_slime.png` | `48×48` | 14 | `(24, 44)` | `idle` 4, `attack` 4, `hurt` 2, `die` 4 |
| `enemies/enemy_w1_typo_bug.png` | `48×64` | 14 | `(24, 60)` | `idle` 4, `attack` 4, `hurt` 2, `die` 4 |

### Code-Driven Enemy Movement Rule
Enemies and the World 1 boss do not have `run` frames in their sprite sheets. Missing animations fall back to `idle` at runtime, and horizontal/vertical movement is driven in code (whole-pixel offsets, facing left):
- **NaN Slime:** hop cycle (`y` offsets `0, -3, -5, -3, 0` per hop + 1-frame landing pause on `idle` frame 0).
- **Typo Bug:** fast scuttle (`2x` slime speed, `0/-1 px` vertical jitter every second frame).
- **Syntax Golem:** slow heavy stomp (`0.5x` slime speed; every 6th logical frame a `1 px` drop and `1 px` stage shake for 2 frames, disabled under `prefers-reduced-motion`).

## Code-Drawn UI & FX (`client/public/assets/manifest/*.json`)
- `ui/ui_meter.png`: `64×16`, 8 frames (0–5 filled, 6–7 ready blink)
- `ui/ui_special_button.png`: `64×24`, 3 frames (disabled, ready, pressed)
- `ui/ui_question_panel.png`: `48×48`, 1 frame (9-slice, 8 px border)
- `ui/ui_heart.png`: `16×16`, 2 frames (full, empty)
- `fx/fx_special_byte_proj.png`: `24×12`, 4 frames
- `fx/fx_special_byte_hit.png`: `64×64`, 6 frames
- `fx/fx_hit_spark.png`: `32×32`, 4 frames
- `fx/fx_smoke_puff.png`: `32×32`, 4 frames
- `fx/fx_shockwave.png`: `64×32`, 4 frames

## Page Transition (Hyperspace Warp)
The warp is the one deliberate exception to the pixel-art style: it is a smooth, full-viewport anti-aliased `<canvas>` effect; all game scenes stay pixel art.
- **Boss variant:** Total `1.7 s` (`2.5 s` loading cap, `0.2 s` short fade under `prefers-reduced-motion`, no white flash layer). Uses the same outward warp as the normal variant with a linear-RGB environment colour shift from space blue to toxic green and amber (`200–1200 ms`), a faint flat-top hexagonal honeycomb barrier (`700–1700 ms`), a dark centre hexagon (`800–1300 ms`) with a multi-pass warm-white/amber glowing rim, `6` deterministic growing cracks (`1000–1350 ms`), honeycomb shatter (`1250–1700 ms`), and a hexagonal `destination-out` opening (`1300–1700 ms`) revealing the destination page.

## Combat feel
- **Per-enemy engage distances & hurtboxes:** Hurtboxes are derived from each sprite's sidecar and the opaque alpha bounding box of idle frame `0`, inset by `2 px` (fallback `50%` cell width × `70%` cell height centred above pivot; no hard-coded sprite sizes). Enemies stop at per-enemy engage distances (`nan_slime` `200 px`, `typo_bug` `210 px`, `syntax_golem` `270 px`, auto-clamped inside `480 px` stage). A `6 px` wide deflect box sits directly in front of the hurtbox for wrong-answer shots.
- **Projectiles, enemy ranged attacks & one-shot die:** Normal bullets are code-drawn (`8×3 px` cream `#EFE6C0` core, `6 px` light-orange `#F5A04A` tail, `1 px` `#1B1F1A` outline, whole pixels, `420 px/s`). On wrong answers, enemies fire ranged projectiles on their attack frame (`slime` olive glob at `160 px/s` in a short hop arc, `typo_bug` orange spark dart at `260 px/s`, `syntax_golem` `fx_shockwave` at `120 px/s`). Hero `die` and enemy `die` play as one-shot animations holding their last frame (`hurt` plays once and returns to `idle`); `3`-frame hit-stop and `1–2 px` shake (disabled under `prefers-reduced-motion`).
- **Hero hurt & hit feedback:** Hero `"hurt"` (`0.6×` fps, held at least `450 ms`) plays on enemy projectile contact with a guaranteed fallback at the hero front edge if the projectile despawns or exceeds `RETALIATE_CONTACT_DEADLINE_MS` (`900 ms` base; previously `"hurt"` started early at `RETALIATE` entry so it finished before slow projectiles arrived). Feedback includes a `2 px` knockback returning over `200 ms`, a `3`-frame `source-atop` white tint flash (`0.6` alpha on scratch canvas), `3`-frame hit-stop, `1 px` stage shake, and floating `"-1"` text (`700 ms`); under `prefers-reduced-motion`, knockback, shake, and tint flash are disabled while `"hurt"` and `"-1"` remain. On the final lethal hit, `"hurt"` completes its minimum hold before transitioning to `"die"` and `"QUEST FAILED"`.
- **Special flow & demo stand-ins:** Filling the `DEMO` meter (`0–5`) unlocks `SPECIAL (S)`, opening a canvas `ui_question_panel.png` 9-slice question (`1–3` / click). On a correct answer, the hero plays `"ultimate"` at `0.6×` fps (holding its last frame until the special ends). By default (`SPECIAL_STYLE = 'beam'`), `"SEMICOLON BEAM"` plays: `800 ms` 9-slice banner, `500 ms` charge (muzzle orb `4 -> 22 px`, `34` spiral aura squares, `7` smoke puffs + `12` dust squares at `y = 200`, dithered ground ellipse, `0 -> 0.25` dim), fire-out at `900 px/s` to the enemy hurtbox near edge (layered `14 px` orange / `10 px` light-orange / `6 px` cream / `2 px` white + `1 px` cyan `<= 4 Hz` ripple edges, scrolling checker-dithered energy stripes at `240 px/s`, `2` smoke puffs per `100 ms`), `700 ms` sustain (`2 px` shake & recoil, impact sparks, ground cracks), and `250 ms` fade followed by scale-`2` `fx_special_byte_hit` + `fx_shockwave` + `12` shards + `5`-frame hit-stop + `"SPECIAL HIT!"` (`900 ms`). `SPECIAL_STYLE = 'barrage'` switches back to the 5-bullet barrage. Safety limits: max dim `0.25` (`0.15` reduced motion), no full-screen flash, no red, bolts/shake/spiral/ripple/flow disabled under `prefers-reduced-motion`. Wrong answers fizzle (`7` cyan dots) and reset the meter with no life lost. Meter values and question answers are owned by the demo provider as stand-ins for the server battle session on Days 23–25.
- **Config & scrolling:** All combat tuning constants live in `client/src/game/combat/combatConfig.js`. `bg_w1_far` stays static until tileable mid/near art exists, while the `32 px` ground band and deterministic W1-palette props on `y = 200` scroll `1:1`.
