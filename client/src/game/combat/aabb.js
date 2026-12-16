/**
 * Pure 2D AABB overlap and swept-segment intersection helpers.
 * No DOM or canvas dependencies.
 */

export function rectsOverlap(a, b) {
  if (!a || !b) return false
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

/**
 * Swept AABB test from prevRect to nextRect against static targetRect.
 * Prevents fast projectiles from tunneling through thin hurtboxes.
 */
export function sweptRectOverlap(prevRect, nextRect, targetRect) {
  if (!prevRect || !nextRect || !targetRect) return false
  if (rectsOverlap(prevRect, targetRect) || rectsOverlap(nextRect, targetRect)) {
    return true
  }

  const dx = nextRect.x - prevRect.x
  const dy = nextRect.y - prevRect.y

  // Expanded target bounds (Minkowski sum with moving rect's size)
  const minX = targetRect.x - prevRect.width
  const maxX = targetRect.x + targetRect.width
  const minY = targetRect.y - prevRect.height
  const maxY = targetRect.y + targetRect.height

  let tEnter = 0
  let tExit = 1

  if (dx === 0) {
    if (prevRect.x <= minX || prevRect.x >= maxX) return false
  } else {
    const t1 = (minX - prevRect.x) / dx
    const t2 = (maxX - prevRect.x) / dx
    tEnter = Math.max(tEnter, Math.min(t1, t2))
    tExit = Math.min(tExit, Math.max(t1, t2))
  }

  if (dy === 0) {
    if (prevRect.y <= minY || prevRect.y >= maxY) return false
  } else {
    const t1 = (minY - prevRect.y) / dy
    const t2 = (maxY - prevRect.y) / dy
    tEnter = Math.max(tEnter, Math.min(t1, t2))
    tExit = Math.min(tExit, Math.max(t1, t2))
  }

  return tEnter <= tExit && tExit >= 0 && tEnter <= 1
}
