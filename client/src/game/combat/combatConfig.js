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

// Projectile constants
export const BULLET_SPEED = 420 // px/s
export const BULLET_WIDTH = 8
export const BULLET_HEIGHT = 3
export const BULLET_TAIL_LENGTH = 6
export const BULLET_LIFETIME_SEC = 1.6
export const BULLET_POOL_MAX = 32
export const SPECIAL_DAMAGE_MULTIPLIER = 3

// Hurtbox & deflect box constants
export const HURTBOX_INSET_PX = 2
export const DEFLECT_BOX_WIDTH = 6

// Encounter spacing & timing
export const ENGAGE_DISTANCE = 150 // distance from muzzle X to enemy hurtbox left edge
export const ADVANCE_DISTANCE = 160 // camera scroll distance between quests
export const ADVANCE_SPEED = 120 // px/s during ADVANCE
export const ENEMY_APPROACH_SPEED = 55 // base px/s for nan_slime

export const HIT_STOP_FRAMES = 3
export const HIT_SHAKE_PX = 2
export const HIT_SHAKE_FRAMES = 4
export const ENEMY_DEAD_HOLD_MS = 500
export const QUEST_HOLD_AFTER_DEAD_MS = 250
export const QUEST_FAIL_HOLD_MS = 1100
export const MAX_DISPLAY_LIVES = 3
export const TOTAL_QUEST_COUNT = 6
