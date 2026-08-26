// Pure collision geometry. No game state, no Math.hypot/sqrt in comparisons.

/**
 * True when two circles overlap strictly (touching is NOT a hit).
 * Squared-distance comparison keeps the hot path sqrt-free.
 */
export function circleOverlap(x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const rr = r1 + r2;
  return dx * dx + dy * dy < rr * rr;
}

/** Hitbox radius: 70% of the visual radius (see BULLET.hitboxScale). */
export function hitRadius(visualR) {
  return visualR * 0.7;
}

/** True when point (px, py) lies strictly inside the circle. */
export function within(x, y, r, px, py) {
  const dx = px - x;
  const dy = py - y;
  return dx * dx + dy * dy < r * r;
}
