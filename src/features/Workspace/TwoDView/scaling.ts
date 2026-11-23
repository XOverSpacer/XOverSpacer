const CANONICAL_CANVAS_WIDTH = 400;
const RADIUS_FACTOR = 0.3;
const MAX_BASE_RADIUS = 15;
const MIN_SCALE = 0.8;
const MAX_SCALE = 2.4;

export function calculateScale(canvasWidth: number, neighbourSpacing: number) {
  const sizeScale = Math.min(Math.max(MIN_SCALE, canvasWidth / CANONICAL_CANVAS_WIDTH), MAX_SCALE);
  const radius = Math.min(
    Math.max(0, neighbourSpacing * RADIUS_FACTOR),
    MAX_BASE_RADIUS * sizeScale,
  );
  return { sizeScale, radius };
}
