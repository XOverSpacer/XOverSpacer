import { describe, expect, test } from "vitest";

import { makeColourScale, makeHexColourScale, pickColour } from "./colourSelection";

const BLACK_WHITE = ["#000000", "#ffffff"];
const HEX = /^#[0-9a-f]{6}$/;

describe("pickColour", () => {
  const colours = ["a", "b", "c", "d", "e"];

  test("maps the bottom and top of the range to the first and last colours", () => {
    expect(pickColour(0, 5, colours)).toBe("a");
    expect(pickColour(4, 5, colours)).toBe("e");
  });

  test("spreads a larger range across fewer colours", () => {
    expect(pickColour(4, 10, ["low", "high"])).toBe("low");
    expect(pickColour(5, 10, ["low", "high"])).toBe("high");
  });

  test("a value equal to the range size is past the end", () => {
    // callers clamp to rangeSize - 1; this pins down what happens if one doesn't
    expect(pickColour(5, 5, colours)).toBeUndefined();
  });
});

describe("makeColourScale", () => {
  test("interpolates evenly from the first colour to the last", () => {
    expect(makeColourScale(3, BLACK_WHITE)).toEqual([
      "color-mix(in oklab, #000000 100%, #000000 0%)",
      "color-mix(in oklab, #000000 50%, #ffffff 50%)",
      "color-mix(in oklab, #ffffff 100%, #ffffff 0%)",
    ]);
  });

  test.each([0, 1, -3])("n = %s gives just the low end", (n) => {
    expect(makeColourScale(n, BLACK_WHITE)).toEqual(["#000000"]);
  });

  test("is capped at 1000 colours", () => {
    expect(makeColourScale(5000, BLACK_WHITE)).toHaveLength(1000);
  });

  test("returns exactly n colours", () => {
    expect(makeColourScale(7, BLACK_WHITE)).toHaveLength(7);
  });
});

describe("makeHexColourScale", () => {
  test("returns plain #rrggbb strings", () => {
    const scale = makeHexColourScale(10, ["#35193e", "#ad1759", "#f6b48f"]);
    expect(scale).toHaveLength(10);
    for (const colour of scale) {
      expect(colour).toMatch(HEX);
    }
  });

  test("starts and ends on the palette's own colours", () => {
    const scale = makeHexColourScale(5, ["#35193e", "#ad1759", "#f6b48f"]);
    expect(scale[0]).toBe("#35193e");
    expect(scale.at(-1)).toBe("#f6b48f");
  });

  test("the midpoint of black and white is a grey", () => {
    const [, mid] = makeHexColourScale(3, BLACK_WHITE);
    expect(mid.slice(1, 3)).toBe(mid.slice(3, 5));
    expect(mid.slice(3, 5)).toBe(mid.slice(5, 7));
    expect(mid).not.toBe("#000000");
    expect(mid).not.toBe("#ffffff");
  });

  test("is capped at 1000 colours", () => {
    expect(makeHexColourScale(5000, BLACK_WHITE)).toHaveLength(1000);
  });
});
