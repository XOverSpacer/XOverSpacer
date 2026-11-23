import { hex_to_rgb, oklab_to_rgb, rgb_to_oklab } from "oklab.ts/dist/oklab.ts";

// const DEFAULT_COLOURS = ["#3469e5", "#79a5f1", "#cddced", "#f8c69e", "#f29262", "#ef624f"];
// Seaborn's `rocket` palette
const DEFAULT_COLOURS = ["#701f57", "#ad1759", "#e13342", "#f37651", "#f6b48f"].toReversed();
// upper bound on distinct colours in a scale. the legend draws one strip per colour in a
// 20px column, and more than a few dozen shades are indistinguishable there anyway
const MAX_COLOURS = 1000;

// Interpolate between 2 colours in Oklab space.
// Colours should be provided as RGB hex strings.
// `pos` should be a number in [0, 1] corresponding to the position between the two colours.
// Returns a CSS string representing the interpolated colour.
function lerp(colour1: string, colour2: string, pos: number): string {
  const percent1 = `${(1 - pos) * 100}%`;
  const percent2 = `${pos * 100}%`;
  return `color-mix(in oklab, ${colour1} ${percent1}, ${colour2} ${percent2})`;
}

export function pickColour(numSpacers: number, spacerRangeSize: number, colours: string[]): string {
  return colours[Math.floor((numSpacers * colours.length) / spacerRangeSize)];
}

// Pick `n` colours by lerping between the provided colours in Oklab space.
// returns exactly `n` colours, between 1 and MAX_COLOURS. a single colour is the low end
export function makeColourScale(n: number, colours: string[] = DEFAULT_COLOURS): string[] {
  return sampleScale(n, colours, lerp);
}

// Same scale as `makeColourScale`, but as plain `#rrggbb` strings.
// three.js cannot parse CSS `color-mix()`, so the 3D view needs the colours worked out.
export function makeHexColourScale(n: number, colours: string[] = DEFAULT_COLOURS): string[] {
  return sampleScale(n, colours, lerpHex);
}

function sampleScale(
  n: number,
  colours: string[],
  mix: (colour1: string, colour2: string, pos: number) => string,
): string[] {
  n = Math.min(Math.max(n, 1), MAX_COLOURS);
  // a single sample has no span to spread across, so it sits at the low end
  if (n === 1) return [colours[0]];

  const res = [];
  // Sample evenly across the interpolated space
  for (let i = 0; i < n; i++) {
    const pos = i / (n - 1);
    const posScaled = pos * (colours.length - 1);
    // now lerp between floor(posScaled) and ceil(posScaled)
    const chosen = mix(
      colours[Math.floor(posScaled)],
      colours[Math.ceil(posScaled)],
      posScaled - Math.floor(posScaled),
    );
    res.push(chosen);
  }

  return res;
}

// numeric equivalent of `lerp`: interpolates two `#rrggbb` colours in Oklab space
function lerpHex(colour1: string, colour2: string, pos: number): string {
  const from = rgb_to_oklab(hex_to_rgb(colour1));
  const to = rgb_to_oklab(hex_to_rgb(colour2));
  const { r, g, b } = oklab_to_rgb({
    L: from.L + (to.L - from.L) * pos,
    a: from.a + (to.a - from.a) * pos,
    b: from.b + (to.b - from.b) * pos,
  });

  // oklab_to_rgb gives whole numbers in 0..255
  return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
}
