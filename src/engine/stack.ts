/**
 * Burger stack geometry. A layer is drawn so that its `base` line sits on the
 * current stack level; the level then rises by `stack_height` (assets/README).
 * All numbers are in pack units (canvas_width wide); multiply by a scale to draw.
 */
export interface StackLayerMeta {
  height: number;
  base: number;
  stack_height: number;
}

export interface Placement {
  index: number;
  /** Distance from the stack floor to the layer's bottom edge (can be < 0). */
  bottom: number;
  height: number;
}

export interface StackGeometry {
  placements: Placement[];
  /** Final stack level (sum of stack_height). */
  level: number;
  /** Lowest point any layer reaches (≤ 0). */
  minBottom: number;
  /** Highest point any layer reaches. */
  maxTop: number;
}

export function stackGeometry(layers: readonly StackLayerMeta[]): StackGeometry {
  let level = 0;
  let minBottom = 0;
  let maxTop = 0;
  const placements = layers.map((l, index) => {
    const bottom = level - (l.height - l.base);
    minBottom = Math.min(minBottom, bottom);
    maxTop = Math.max(maxTop, bottom + l.height);
    level += l.stack_height;
    return { index, bottom, height: l.height };
  });
  return { placements, level, minBottom, maxTop };
}

/** Real-world height used by the height meter and fun titles (10 units = 1 cm). */
export function stackHeightCm(level: number): number {
  return Math.round(level / 10);
}
