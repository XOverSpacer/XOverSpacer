import { MathUtils } from "three";

const PIXELS_PER_LINE = 40;
const TOUCHPAD_SENSITIVITY = 10;
const BIGIGEST_PIXEL_DELTA = 150;
const PIXELS_PER_STEP = 60;

// The default zooming behaviour is very inconsistent on different
// computers and using different hardware. To cap the max change in zoom
// we need to create our own event handler.
// The approach is inspired by MapBox
// Returns the number of number of "zoom steps", optimised for 5% zoom
export function normaliseWheelDelta(e: WheelEvent): number {
  let delta = e.deltaY;

  // Some web browsers measure in lines, others measure pixels
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    delta *= PIXELS_PER_LINE;
  }
  // Pinch doesn't change zoom much
  if (e.ctrlKey) {
    delta *= TOUCHPAD_SENSITIVITY;
  }

  return MathUtils.clamp(delta, -BIGIGEST_PIXEL_DELTA, BIGIGEST_PIXEL_DELTA) / PIXELS_PER_STEP;
}
