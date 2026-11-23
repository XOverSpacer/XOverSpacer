import { describe, expect, test } from "vitest";

import type { Design, SequenceBase, Strand } from "@/backend/dna";

import { spacerColour, stapleSpacerHeatmap } from "./spacerHeatmap";

const COLOURS = ["#000000", "#ffffff"];

function strand(id: number, type: Strand["type"], spacers: SequenceBase[][]): Strand {
  return {
    id,
    type,
    circular: false,
    domains: spacers.concat([[]]).map((_, i) => ({
      helixId: i,
      start: 0,
      end: 3,
      forward: true,
    })),
    crossovers: spacers.map((spacer, i) => ({
      crossoverId: id * 100 + i,
      afterDomainIndex: i,
      spacer,
    })),
  };
}

function design(strands: Strand[]): Design {
  return { lattice: "square", helices: [], strands, insertions: [], deletions: [] };
}

describe("stapleSpacerHeatmap", () => {
  test("max is the longest staple spacer, with one colour per length from 0", () => {
    const heatmap = stapleSpacerHeatmap(
      design([
        strand(1, "staple", [
          ["T", "T"],
          ["T", "T", "T", "T", "T"],
        ]),
        strand(2, "staple", [["T"]]),
      ]),
      COLOURS,
    );

    expect(heatmap.max).toBe(5);
    expect(heatmap.colours).toHaveLength(6);
  });

  test("ignores scaffold spacers", () => {
    const heatmap = stapleSpacerHeatmap(
      design([
        strand(0, "scaffold", [["N", "N", "N", "N", "N", "N", "N", "N", "N"]]),
        strand(1, "staple", [["T", "T"]]),
      ]),
      COLOURS,
    );

    expect(heatmap.max).toBe(2);
  });

  test("no staple spacers gives max 0 and a single colour", () => {
    const heatmap = stapleSpacerHeatmap(design([strand(1, "staple", [])]), COLOURS);

    expect(heatmap).toEqual({ max: 0, colours: ["#000000"] });
  });
});

describe("spacerColour", () => {
  const heatmap = stapleSpacerHeatmap(
    design([strand(1, "staple", [["T", "T", "T", "T"]])]),
    COLOURS,
  );

  test("0 is the low end and the max is the high end", () => {
    expect(spacerColour(heatmap, 0)).toBe("#000000");
    expect(spacerColour(heatmap, 4)).toBe("#ffffff");
  });

  test("a length above the max is clamped to the high end", () => {
    expect(spacerColour(heatmap, 40)).toBe("#ffffff");
  });

  test("every length up to the max has a colour", () => {
    for (let length = 0; length <= heatmap.max; length++) {
      expect(spacerColour(heatmap, length)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
