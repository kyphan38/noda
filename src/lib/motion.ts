// Motion helpers with no React, so vitest can cover them.

export { reducedMotion } from '@/shared/motion/motion';

/** Close the drawer past a third of its width, or on a fast flick left. */
export function drawerShouldClose(dx: number, width: number, velocityPxPerMs: number): boolean {
  return dx < -width / 3 || velocityPxPerMs < -0.5;
}

/** Dragging right past the open position only moves a little. */
export function drawerOffset(dx: number): number {
  return dx <= 0 ? dx : dx * 0.2;
}
