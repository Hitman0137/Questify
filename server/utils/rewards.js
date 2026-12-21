const DIFFICULTY_BASE_XP = {
  easy: 20,
  medium: 35,
  hard: 50,
};

const ACCURACY_BY_LIVES = {
  1: 0.6,
  2: 0.8,
  3: 1.0,
};

const SPEED_BONUS_MIN_MS = 5000;
const SPEED_BONUS_MAX_MS = 300000;
const DAILY_XP_CAP = 500;
const MAX_HINTS_PER_SESSION = 10;
const BOSS_XP_MULTIPLIER = 1.5;

export { BOSS_XP_MULTIPLIER, DAILY_XP_CAP, MAX_HINTS_PER_SESSION };

/**
 * Pure XP calculation for a cleared mission.
 * Never reads Date.now() or Math.random(); bad inputs fall back to safe defaults.
 */
export function computeXp({ difficulty, livesLeft, elapsedMs, hintsUsed, isBoss = false } = {}) {
  const livesNum = Number(livesLeft);
  if (!Number.isFinite(livesNum) || livesNum <= 0) {
    return 0;
  }

  const clampedLives = Math.min(3, Math.max(1, Math.floor(livesNum)));
  const diffKey = typeof difficulty === 'string' ? difficulty.trim().toLowerCase() : '';
  const base = DIFFICULTY_BASE_XP[diffKey] ?? DIFFICULTY_BASE_XP.easy;
  const accuracy = ACCURACY_BY_LIVES[clampedLives];
  const baseAccuracy = base * accuracy;

  const elapsedNum = Number(elapsedMs);
  let speedBonus = 0;
  if (Number.isFinite(elapsedNum) && elapsedNum >= SPEED_BONUS_MIN_MS && elapsedNum < SPEED_BONUS_MAX_MS) {
    const ratio = (SPEED_BONUS_MAX_MS - elapsedNum) / (SPEED_BONUS_MAX_MS - SPEED_BONUS_MIN_MS);
    speedBonus = base * 0.2 * ratio;
  }

  const hintsNum = Number(hintsUsed);
  const safeHints = Number.isFinite(hintsNum) && hintsNum > 0 ? Math.floor(hintsNum) : 0;

  const floorXp = 0.5 * baseAccuracy;
  const raw = baseAccuracy + speedBonus - 5 * safeHints;
  const multiplied = Math.max(floorXp, raw) * (isBoss ? BOSS_XP_MULTIPLIER : 1);
  const xp = Math.floor(multiplied);

  return Number.isFinite(xp) && xp >= 0 ? xp : 0;
}

/**
 * Clamp remaining lives into 1..3 stars.
 */
export function starsFromLives(lives) {
  const n = Number(lives);
  if (!Number.isFinite(n)) return 1;
  return Math.min(3, Math.max(1, Math.floor(n)));
}

/**
 * Cumulative XP required to reach level L (L >= 1).
 */
export function xpForLevel(level) {
  const n = Number(level);
  if (!Number.isFinite(n) || n <= 1) return 0;
  const l = Math.floor(n);
  return 40 * (l - 1) * (l - 1);
}

/**
 * Compute level from total XP.
 */
export function levelFromXp(xp) {
  const n = Number(xp);
  const safeXp = Number.isFinite(n) && n > 0 ? n : 0;
  return 1 + Math.floor(Math.sqrt(safeXp / 40));
}

/**
 * Compute level, XP earned into the current level, and XP span to next level.
 */
export function getLevelProgress(xp) {
  const n = Number(xp);
  const safeXp = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  const level = levelFromXp(safeXp);
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  return {
    level,
    xpIntoLevel: Math.max(0, safeXp - currentLevelXp),
    xpForNextLevel: Math.max(0, nextLevelXp - currentLevelXp),
  };
}

/**
 * Return only newly earned trophy IDs based on totalClears and stars.
 */
export function evaluateTrophies({ totalClears = 0, stars = 0, alreadyHave = [] } = {}) {
  const owned = new Set(Array.isArray(alreadyHave) ? alreadyHave : []);
  const clears = Number.isFinite(Number(totalClears)) ? Number(totalClears) : 0;
  const starCount = Number.isFinite(Number(stars)) ? Number(stars) : 0;
  const unlocked = [];

  if (clears >= 1 && !owned.has('first_clear')) {
    unlocked.push('first_clear');
  }
  if (starCount >= 3 && !owned.has('flawless')) {
    unlocked.push('flawless');
  }
  if (clears >= 5 && !owned.has('five_clears')) {
    unlocked.push('five_clears');
  }

  return unlocked;
}

/**
 * Format a server timestamp (ms) into UTC yyyy-mm-dd.
 */
export function getUtcDayString(nowMs) {
  const n = Number(nowMs);
  const safeMs = Number.isFinite(n) ? n : 0;
  return new Date(safeMs).toISOString().slice(0, 10);
}
