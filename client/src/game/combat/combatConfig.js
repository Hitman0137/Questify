/**
 * Single source of truth for Day 20B combat demo tuning constants.
 * All coordinates are in 480x270 stage pixels unless noted.
 */

// Hero screen X anchor (fixed while camera scrolls)
export const HERO_SCREEN_X = 72

// Muzzle offset relative to hero pivot (72, 200) -> (96, 156)
export const MUZZLE_OFFSET_X = 24
export const MUZZLE_OFFSET_Y = -44

// Local frame index in hero attack/ultimate animation that spawns the projectile
export const HERO_ATTACK_FRAME = 1
export const SPECIAL_FIRE_FRAME = 2
export const SPECIAL_ULTIMATE_FPS_SCALE = 0.6

// Hero hurt & hit-feedback constants
export const HERO_HURT_FPS_SCALE = 0.6
export const HERO_HURT_MIN_MS = 450
export const HERO_KNOCKBACK_PX = 2
export const HERO_KNOCKBACK_RETURN_MS = 200
export const HERO_HURT_FLASH_FRAMES = 3
export const HERO_HIT_STOP_FRAMES = 3
export const HERO_HIT_SHAKE_PX = 1
export const HERO_MINUS_ONE_MS = 700
export const RETALIATE_CONTACT_DEADLINE_MS = 900

// Special ability style: 'beam' (default) | 'barrage'
export const SPECIAL_STYLE = 'beam'

// Special ability ("Semicolon Barrage" / "Semicolon Beam") VFX & timing constants
export const SPECIAL_NAME_W1 = 'SEMICOLON BARRAGE'
export const SPECIAL_BEAM_NAME_W1 = 'SEMICOLON BEAM'
export const SPECIAL_BANNER_MS = 800
export const SPECIAL_CHARGE_MS = 400
export const SPECIAL_BEAM_CHARGE_MS = 500
export const SPECIAL_BEAM_ORB_MIN_PX = 4
export const SPECIAL_BEAM_ORB_MAX_PX = 22
export const SPECIAL_BEAM_AURA_COUNT = 34
export const SPECIAL_BEAM_CHARGE_SMOKE_COUNT = 7
export const SPECIAL_BEAM_CHARGE_DUST_COUNT = 12
export const SPECIAL_BEAM_EXTEND_PXPS = 900
export const SPECIAL_BEAM_FLOW_PXPS = 240
export const SPECIAL_BEAM_THICKNESS = {
  outer: 14,
  mid: 10,
  core: 6,
  centre: 2,
}
export const SPECIAL_BEAM_RIPPLE_MAX_HZ = 4
export const SPECIAL_BEAM_SMOKE_PER_100MS = 2
export const SPECIAL_BEAM_SUSTAIN_MS = 700
export const SPECIAL_BEAM_SUSTAIN_SPARK_COUNT = 14
export const SPECIAL_BEAM_SHAKE_PX = 2
export const SPECIAL_BEAM_RECOIL_PX = 2
export const SPECIAL_BEAM_FADE_MS = 250
export const SPECIAL_AURA_PARTICLE_COUNT = 32
export const SPECIAL_DIM_MAX_ALPHA = 0.25
export const SPECIAL_DIM_FADE_IN_MS = 150
export const SPECIAL_DIM_FADE_OUT_MS = 200
export const SPECIAL_DIM_REDUCED_ALPHA = 0.15

export const SPECIAL_BARRAGE_COUNT = 5
export const SPECIAL_BARRAGE_INTERVAL_MS = 70
export const SPECIAL_BARRAGE_SPREAD_Y = [-8, -4, 0, 4, 8]
export const SPECIAL_PROJECTILE_SCALE = 2
export const SPECIAL_IMPACT_SCALE = 2

export const SPECIAL_TRAIL_MIN_PER_TICK = 2
export const SPECIAL_TRAIL_MAX_PER_TICK = 3
export const SPECIAL_EMBER_MIN_MS = 250
export const SPECIAL_EMBER_MAX_MS = 400

export const SPECIAL_BOLT_MAX_HZ = 4
export const SPECIAL_BOLT_INTERVAL_MS = 250
export const SPECIAL_BOLT_CROSSFADE_MS = 100
export const SPECIAL_BOLT_COUNT = 3

export const SPECIAL_SHARD_COUNT = 12
export const SPECIAL_HIT_STOP_FRAMES = 5
export const SPECIAL_SHAKE_PX = 3
export const SPECIAL_SHAKE_FRAMES = 8
export const SPECIAL_HIT_TEXT_MS = 900
export const SPECIAL_FIZZLE_DOT_COUNT = 7

// Projectile constants
export const BULLET_SPEED = 420 // px/s
export const BULLET_WIDTH = 8
export const BULLET_HEIGHT = 3
export const BULLET_TAIL_LENGTH = 6
export const BULLET_LIFETIME_SEC = 1.6
export const BULLET_POOL_MAX = 32
export const SPECIAL_DAMAGE_MULTIPLIER = 3

// Enemy ranged attack frames & projectile speeds (px/s)
export const ENEMY_ATTACK_FRAME_BY_ENEMY = {
  nan_slime: 1,
  typo_bug: 1,
  syntax_golem: 1,
}
export const ENEMY_PROJECTILE_SPEED_BY_ENEMY = {
  nan_slime: 160,
  typo_bug: 260,
  syntax_golem: 120,
}

// Hurtbox & deflect box constants
export const HURTBOX_INSET_PX = 2
export const DEFLECT_BOX_WIDTH = 6

// Per-enemy engage distances (px from muzzle X to enemy hurtbox left edge)
export const ENGAGE_DISTANCE = 200
export const ENGAGE_DISTANCE_BY_ENEMY = {
  nan_slime: 200,
  typo_bug: 210,
  syntax_golem: 270,
}

export const ADVANCE_DISTANCE = 160 // camera scroll distance between quests
export const ADVANCE_SPEED = 120 // px/s during ADVANCE
export const ENEMY_APPROACH_SPEED = 55 // base px/s for nan_slime

export const HIT_STOP_FRAMES = 3
export const HIT_SHAKE_PX = 2
export const HIT_SHAKE_FRAMES = 4
export const ENEMY_HIT_SHAKE_PX = 1
export const SPECIAL_HIT_SHAKE_PX = 4
export const SPECIAL_HIT_SHAKE_FRAMES = 6
export const ENEMY_DEAD_HOLD_MS = 500
export const QUEST_HOLD_AFTER_DEAD_MS = 250
export const QUEST_FAIL_HOLD_MS = 1100
export const RETALIATE_TIMEOUT_MS = 2800
export const MAX_DISPLAY_LIVES = 3
export const TOTAL_QUEST_COUNT = 6

// Restart scope on 0 lives: 'quest' (same quest) or 'all' (Q1)
export const FAIL_RESTART_SCOPE = 'quest'
