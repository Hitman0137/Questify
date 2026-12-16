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
