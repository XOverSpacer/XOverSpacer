import { describe, expect, test } from "vitest";

import { COLOUR_SCALE_OPTIONS, DEFAULT_SCALE_NAME, getScaleColours } from "./colourScaleOptions";

describe("COLOUR_SCALE_OPTIONS", () => {
  test("names are unique", () => {
    const names = COLOUR_SCALE_OPTIONS.map((option) => option.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("includes the default scale", () => {
    expect(COLOUR_SCALE_OPTIONS.some((option) => option.name === DEFAULT_SCALE_NAME)).toBe(true);
  });

  test.each(COLOUR_SCALE_OPTIONS)("$name has 6 distinct #rrggbb colours", ({ colours }) => {
    expect(colours).toHaveLength(6);
    for (const colour of colours) {
      expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    }
    // the legend uses each colour as a React key
    expect(new Set(colours).size).toBe(colours.length);
  });
});

describe("getScaleColours", () => {
  test("finds a scale by name", () => {
    expect(getScaleColours("viridis", false).name).toBe("viridis");
  });

  test("falls back to the default scale for an unknown name", () => {
    expect(getScaleColours("not-a-scale", false).name).toBe(DEFAULT_SCALE_NAME);
  });

  test("reversed gives the colours backwards without changing the shared list", () => {
    const original = [...getScaleColours("viridis", false).colours];

    expect(getScaleColours("viridis", true).colours).toEqual(original.toReversed());
    expect(getScaleColours("viridis", false).colours).toEqual(original);
  });
});
