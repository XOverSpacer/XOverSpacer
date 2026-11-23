import { describe, expect, test } from "vitest";

import type { Design, StrandType } from "./design";
import {
  computeSlices,
  crossoverGap,
  crossoverOrientation,
  latticeOrientations,
  placeCrossover,
  pruneSelection,
  sliceLabel,
  visibleSlices,
} from "./slice";
import type { SliceSet } from "./slice";

// 2x2 square: scaffold crosses 0 -> 1 (same row) at base 15, staple crosses 1 -> 2 (same column) at 23
const square: Design = {
  lattice: "square",
  helices: [
    { id: 0, row: 0, col: 0, numPositions: 32 },
    { id: 1, row: 0, col: 1, numPositions: 32 },
    { id: 2, row: 1, col: 1, numPositions: 32 },
    { id: 3, row: 1, col: 0, numPositions: 32 },
  ],
  strands: [
    {
      id: 0,
      type: "scaffold",
      circular: false,
      domains: [
        { helixId: 0, start: 0, end: 15, forward: true },
        { helixId: 1, start: 0, end: 15, forward: false },
      ],
      crossovers: [{ crossoverId: 0, afterDomainIndex: 0, spacer: [] }],
    },
    {
      id: 1,
      type: "staple",
      circular: false,
      domains: [
        { helixId: 1, start: 16, end: 23, forward: true },
        { helixId: 2, start: 16, end: 23, forward: false },
      ],
      crossovers: [{ crossoverId: 1, afterDomainIndex: 0, spacer: [] }],
    },
  ],
  insertions: [],
  deletions: [],
};

describe("placeCrossover", () => {
  test("leaves a forward domain at its high end", () => {
    const strand = square.strands[0];
    expect(placeCrossover(strand, strand.crossovers[0])).toEqual({
      fromHelixId: 0,
      toHelixId: 1,
      index: 15,
      toIndex: 15,
      fromForward: true,
      toForward: false,
    });
  });

  test("leaves a reverse domain at its low end", () => {
    const strand: Design["strands"][number] = {
      id: 9,
      type: "staple",
      circular: false,
      domains: [
        { helixId: 1, start: 8, end: 15, forward: false },
        { helixId: 0, start: 8, end: 15, forward: true },
      ],
      crossovers: [{ crossoverId: 9, afterDomainIndex: 0, spacer: [] }],
    };
    expect(placeCrossover(strand, strand.crossovers[0])).toMatchObject({ index: 8, toIndex: 8 });
  });

  test("wraps the last crossover of a circular strand back to the first domain", () => {
    const strand: Design["strands"][number] = {
      id: 9,
      type: "scaffold",
      circular: true,
      domains: [
        { helixId: 0, start: 0, end: 31, forward: true },
        { helixId: 1, start: 0, end: 31, forward: false },
      ],
      crossovers: [
        { crossoverId: 0, afterDomainIndex: 0, spacer: [] },
        { crossoverId: 1, afterDomainIndex: 1, spacer: [] },
      ],
    };
    expect(placeCrossover(strand, strand.crossovers[1])).toEqual({
      fromHelixId: 1,
      toHelixId: 0,
      index: 0,
      toIndex: 0,
      fromForward: false,
      toForward: true,
    });
  });

  test("rejects a crossover past the end of a linear strand", () => {
    const strand = square.strands[0];
    expect(() =>
      placeCrossover(strand, { crossoverId: 5, afterDomainIndex: 1, spacer: [] }),
    ).toThrow(/out of range/);
  });
});

// crossover placement with both ends at the same base index unless told otherwise,
// leaving a forward domain for a reverse one
const at = (fromHelixId: number, toHelixId: number, index: number, toIndex = index) => ({
  fromHelixId,
  toHelixId,
  index,
  toIndex,
  fromForward: true,
  toForward: false,
});

describe("crossoverGap", () => {
  test("a strand turning back from a forward domain faces the gap after its base", () => {
    expect(crossoverGap(at(0, 1, 15))).toBe(15);
  });

  test("a strand turning back from a reverse domain faces the gap before its base", () => {
    expect(crossoverGap({ ...at(1, 0, 16), fromForward: false, toForward: true })).toBe(15);
  });

  test("has no gap when the strand keeps running the same way", () => {
    expect(crossoverGap({ ...at(0, 1, 15), toForward: true })).toBeNull();
    expect(crossoverGap({ ...at(0, 1, 15), fromForward: false })).toBeNull();
  });
});

describe("crossoverOrientation", () => {
  test("same row is horizontal, same column is vertical", () => {
    expect(crossoverOrientation(square, at(0, 1, 15))).toBe("horizontal");
    expect(crossoverOrientation(square, at(1, 2, 23))).toBe("vertical");
  });

  test("helices in the same row or column need not be adjacent", () => {
    const wide: Design = {
      ...square,
      helices: [
        { id: 0, row: 0, col: 0, numPositions: 32 },
        { id: 1, row: 0, col: 5, numPositions: 32 },
        { id: 2, row: 4, col: 5, numPositions: 32 },
      ],
    };
    expect(crossoverOrientation(wide, at(0, 1, 15))).toBe("horizontal");
    expect(crossoverOrientation(wide, at(1, 2, 15))).toBe("vertical");
  });

  test("has no orientation for diagonal helices", () => {
    expect(crossoverOrientation(square, at(0, 2, 15))).toBeNull();
  });

  test("has no orientation for a crossover back onto the same helix", () => {
    // caDNAno "gap": leaves at 15, re-enters at 17
    expect(crossoverOrientation(square, at(0, 0, 15, 17))).toBeNull();
  });

  test("has no orientation for a slanted crossover whose ends are at different indices", () => {
    expect(crossoverOrientation(square, at(0, 1, 15, 20))).toBeNull();
  });

  describe("on a honeycomb lattice", () => {
    const honeycomb: Design = {
      ...square,
      lattice: "honeycomb",
      helices: [
        { id: 0, row: 0, col: 2, numPositions: 84 },
        { id: 1, row: 0, col: 1, numPositions: 84 },
        { id: 2, row: 1, col: 1, numPositions: 84 },
        { id: 3, row: 1, col: 2, numPositions: 84 },
        { id: 4, row: 0, col: 3, numPositions: 84 },
        { id: 5, row: 0, col: 4, numPositions: 84 },
      ],
      strands: [],
    };

    test("is vertical between helices directly above one another", () => {
      expect(crossoverOrientation(honeycomb, at(2, 1, 29))).toBe("vertical");
      expect(crossoverOrientation(honeycomb, at(1, 2, 29))).toBe("vertical");
      expect(crossoverOrientation(honeycomb, at(0, 3, 29))).toBe("vertical");
    });

    test("tells the two diagonals apart regardless of direction", () => {
      expect(crossoverOrientation(honeycomb, at(1, 0, 29))).toBe("up_right");
      expect(crossoverOrientation(honeycomb, at(0, 1, 29))).toBe("up_right");
      expect(crossoverOrientation(honeycomb, at(0, 4, 29))).toBe("down_right");
      expect(crossoverOrientation(honeycomb, at(4, 0, 29))).toBe("down_right");
    });

    test("never reports horizontal, even for helices in the same row", () => {
      expect(crossoverOrientation(honeycomb, at(1, 4, 29))).toBeNull();
      expect(crossoverOrientation(honeycomb, at(0, 5, 29))).toBeNull();
    });

    test("has no orientation for helices off every lattice direction", () => {
      expect(crossoverOrientation(honeycomb, at(0, 2, 29))).toBeNull();
    });
  });

  test("rejects an unknown helix", () => {
    expect(() => crossoverOrientation(square, at(0, 42, 0))).toThrow(/helix 42 not found/i);
  });
});

describe("computeSlices", () => {
  test("groups the square mock into one slice per gap, tagging each crossover", () => {
    expect(computeSlices(square)).toEqual({
      slices: [
        {
          index: 15,
          crossovers: [
            { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
          ],
        },
        {
          index: 23,
          crossovers: [
            { strandId: 1, crossoverId: 1, orientation: "vertical", strandType: "staple" },
          ],
        },
      ],
      unsliced: [],
    });
  });

  test("puts both halves of a double crossover in one slice", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0], // turns back at base 15, facing the gap 15|16
        {
          // the other half: turns back at base 16, facing the same gap
          id: 2,
          type: "scaffold",
          circular: false,
          domains: [
            { helixId: 1, start: 16, end: 31, forward: false },
            { helixId: 0, start: 16, end: 31, forward: true },
          ],
          crossovers: [{ crossoverId: 7, afterDomainIndex: 0, spacer: [] }],
        },
      ],
    };
    expect(computeSlices(design)).toEqual({
      slices: [
        {
          index: 15,
          crossovers: [
            { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
            { strandId: 2, crossoverId: 7, orientation: "horizontal", strandType: "scaffold" },
          ],
        },
      ],
      unsliced: [],
    });
  });

  test("keeps crossovers that face different gaps at the same base apart", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0], // turns back at base 15, facing the gap 15|16
        {
          // also at base 15, but coming from the other side: faces the gap 14|15
          id: 2,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 2, start: 15, end: 22, forward: false },
            { helixId: 3, start: 15, end: 22, forward: true },
          ],
          crossovers: [{ crossoverId: 7, afterDomainIndex: 0, spacer: [] }],
        },
      ],
    };
    expect(computeSlices(design).slices.map((s) => s.index)).toEqual([14, 15]);
  });

  test("puts crossovers facing the same gap in one slice", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0],
        {
          id: 2,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 3, start: 8, end: 15, forward: true },
            { helixId: 2, start: 8, end: 15, forward: false },
          ],
          crossovers: [{ crossoverId: 7, afterDomainIndex: 0, spacer: [] }],
        },
      ],
    };
    const { slices } = computeSlices(design);
    expect(slices).toHaveLength(1);
    expect(slices[0].crossovers).toEqual([
      { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
      { strandId: 2, crossoverId: 7, orientation: "horizontal", strandType: "staple" },
    ]);
  });

  test("shares a slice between horizontal and vertical crossovers facing the same gap", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0], // horizontal 0 -> 1 at 15
        {
          id: 2,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 0, start: 8, end: 15, forward: true },
            { helixId: 3, start: 8, end: 15, forward: false },
          ],
          crossovers: [{ crossoverId: 9, afterDomainIndex: 0, spacer: [] }], // vertical 0 -> 3 at 15
        },
      ],
    };
    const { slices } = computeSlices(design);
    expect(slices).toHaveLength(1);
    expect(slices[0].index).toBe(15);
    expect(slices[0].crossovers.map((c) => c.orientation)).toEqual(["horizontal", "vertical"]);
  });

  test("sorts slices by where they sit along the helices", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0], // horizontal at 15
        {
          id: 2,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 3, start: 0, end: 7, forward: true },
            { helixId: 2, start: 0, end: 7, forward: false },
          ],
          crossovers: [{ crossoverId: 7, afterDomainIndex: 0, spacer: [] }], // horizontal at 7
        },
      ],
    };
    expect(computeSlices(design).slices.map((s) => s.index)).toEqual([7, 15]);
  });

  test("returns empty lists for a design without strands", () => {
    expect(computeSlices({ ...square, strands: [] })).toEqual({
      slices: [],
      unsliced: [],
    });
  });

  test("keeps same-helix, diagonal and straight-through crossovers out of the slices", () => {
    const design: Design = {
      ...square,
      strands: [
        square.strands[0], // horizontal at 15
        {
          // caDNAno "gap": scaffold skips base 16 and continues on the same helix
          id: 2,
          type: "scaffold",
          circular: false,
          domains: [
            { helixId: 3, start: 11, end: 15, forward: true },
            { helixId: 3, start: 17, end: 22, forward: true },
          ],
          crossovers: [{ crossoverId: 7, afterDomainIndex: 0, spacer: [] }],
        },
        {
          // diagonal jump across the square
          id: 3,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 0, start: 20, end: 27, forward: false },
            { helixId: 2, start: 20, end: 27, forward: true },
          ],
          crossovers: [{ crossoverId: 8, afterDomainIndex: 0, spacer: [] }],
        },
        {
          // hops helix at base 10 but keeps running forward, so it faces neither gap
          id: 4,
          type: "staple",
          circular: false,
          domains: [
            { helixId: 3, start: 3, end: 10, forward: true },
            { helixId: 2, start: 10, end: 17, forward: true },
          ],
          crossovers: [{ crossoverId: 9, afterDomainIndex: 0, spacer: [] }],
        },
      ],
    };
    const { slices, unsliced } = computeSlices(design);
    expect(slices.map((s) => s.index)).toEqual([15]);
    expect(unsliced).toEqual([
      { strandId: 2, crossoverId: 7 },
      { strandId: 3, crossoverId: 8 },
      { strandId: 4, crossoverId: 9 },
    ]);
  });
});

const bothTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);

describe("visibleSlices", () => {
  const set: SliceSet = {
    slices: [
      {
        index: 15,
        crossovers: [
          { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
          { strandId: 2, crossoverId: 9, orientation: "vertical", strandType: "staple" },
        ],
      },
      {
        index: 23,
        crossovers: [
          { strandId: 1, crossoverId: 1, orientation: "vertical", strandType: "staple" },
        ],
      },
    ],
    unsliced: [],
  };

  test("keeps every slice intact when both orientations are visible", () => {
    expect(visibleSlices(set, new Set(["horizontal", "vertical"]), bothTypes)).toEqual(set.slices);
  });

  test("narrows slices to the visible orientation and drops emptied ones", () => {
    expect(visibleSlices(set, new Set(["horizontal"]), bothTypes)).toEqual([
      {
        index: 15,
        crossovers: [
          { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
        ],
      },
    ]);
  });

  test("returns nothing when no orientation is visible", () => {
    expect(visibleSlices(set, new Set(), bothTypes)).toEqual([]);
  });

  test("narrows slices to the visible strand types and drops emptied ones", () => {
    expect(visibleSlices(set, new Set(["horizontal", "vertical"]), new Set(["scaffold"]))).toEqual([
      {
        index: 15,
        crossovers: [
          { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
        ],
      },
    ]);
  });

  test("returns nothing when no strand type is visible", () => {
    expect(visibleSlices(set, new Set(["horizontal", "vertical"]), new Set())).toEqual([]);
  });

  test("does not mutate the input", () => {
    visibleSlices(set, new Set(["vertical"]), bothTypes);
    expect(set.slices[0].crossovers).toHaveLength(2);
  });
});

describe("pruneSelection", () => {
  const set: SliceSet = {
    slices: [
      {
        index: 15,
        crossovers: [
          { strandId: 0, crossoverId: 0, orientation: "horizontal", strandType: "scaffold" },
          { strandId: 2, crossoverId: 9, orientation: "vertical", strandType: "staple" },
        ],
      },
      {
        index: 23,
        crossovers: [
          { strandId: 1, crossoverId: 1, orientation: "vertical", strandType: "staple" },
        ],
      },
    ],
    unsliced: [],
  };
  const everything = { slices: new Set([15, 23]), crossovers: new Set([0, 9, 1]) };

  test("keeps everything when both orientations stay visible", () => {
    expect(pruneSelection(set, new Set(["horizontal", "vertical"]), bothTypes, everything)).toEqual(
      everything,
    );
  });

  test("forgets slices with nothing left to show and crossovers of hidden orientations", () => {
    expect(pruneSelection(set, new Set(["horizontal"]), bothTypes, everything)).toEqual({
      slices: new Set([15]), // 23 was vertical only
      crossovers: new Set([0]), // 9 and 1 were vertical
    });
  });

  test("keeps a mixed slice selected while dropping its hidden crossovers", () => {
    const pruned = pruneSelection(set, new Set(["vertical"]), bothTypes, everything);
    expect(pruned.slices).toEqual(new Set([15, 23]));
    expect(pruned.crossovers).toEqual(new Set([9, 1]));
  });

  test("clears the selection when no orientation is visible", () => {
    expect(pruneSelection(set, new Set(), bothTypes, everything)).toEqual({
      slices: new Set(),
      crossovers: new Set(),
    });
  });

  test("forgets slices and crossovers of hidden strand types", () => {
    expect(
      pruneSelection(set, new Set(["horizontal", "vertical"]), new Set(["staple"]), everything),
    ).toEqual({
      slices: new Set([15, 23]),
      crossovers: new Set([9, 1]), // 0 is on the scaffold
    });
    expect(
      pruneSelection(set, new Set(["horizontal", "vertical"]), new Set(["scaffold"]), everything),
    ).toEqual({
      slices: new Set([15]), // 23 is staple only
      crossovers: new Set([0]),
    });
  });

  test("drops stale selections that no slice carries", () => {
    const stale = { slices: new Set([15, 99]), crossovers: new Set([0, 77]) };
    expect(pruneSelection(set, new Set(["horizontal", "vertical"]), bothTypes, stale)).toEqual({
      slices: new Set([15]),
      crossovers: new Set([0]),
    });
  });
});

describe("sliceLabel", () => {
  test("names the two bases the slice sits between", () => {
    expect(sliceLabel(15)).toBe("15|16");
  });
});

describe("latticeOrientations", () => {
  test("square designs get rows and columns", () => {
    expect(latticeOrientations("square")).toEqual(["horizontal", "vertical"]);
  });

  test("honeycomb designs get the vertical and both diagonals", () => {
    expect(latticeOrientations("honeycomb")).toEqual(["vertical", "up_right", "down_right"]);
  });
});
