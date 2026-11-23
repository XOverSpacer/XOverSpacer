import { expect, test } from "vitest";

import type { Design, Helix, Strand } from "./design";
import {
  HELIX_RADIUS,
  RISE_PER_BASE,
  BOUNDS_PADDING,
  STRAND_OFFSET_FRACTION,
  Z_DIRECTION,
  basePosition,
  designBounds,
  helixIntervals,
  helixOrigin,
  indexToZ,
  strandBasePosition,
  strandSegments,
} from "./geometry";
import {
  getScaffoldRoute,
  assignScaffoldSeq,
  pairingBase,
  assignStaples,
} from "./sequence/sequenceAssignment";
import { createScaffoldSeq, getScaffoldLength, parseSequence } from "./sequence/sequenceValidation";
import type { AssignedScaffoldStrand } from "./sequence/types";

const PRECISION = 5;

//////////////////////////////////
//       helixOrigin tests      //
//////////////////////////////////

test("calculates the origin for a square lattice helix", () => {
  const origin = helixOrigin("square", 2, 3);

  expect(origin.x).toBeCloseTo(6.75, PRECISION);
  expect(origin.y).toBeCloseTo(-4.5, PRECISION);
  expect(origin.z).toBe(0);
});

test("calculate an even honeycomb lattice position", () => {
  const origin = helixOrigin("honeycomb", 0, 0);

  expect(origin.x).toBeCloseTo(0, PRECISION);
  expect(origin.y).toBeCloseTo(0, PRECISION);
  expect(origin.z).toBe(0);
});

test("calculate an odd honeycomb lattice position", () => {
  const origin = helixOrigin("honeycomb", 0, 1);

  expect(origin.x).toBeCloseTo(HELIX_RADIUS * Math.sqrt(3), PRECISION);
  expect(origin.y).toBeCloseTo(-HELIX_RADIUS, PRECISION);
  expect(origin.z).toBe(0);
});

test("calculate another even honeycomb lattice position", () => {
  const origin = helixOrigin("honeycomb", 1, 1);

  expect(origin.x).toBeCloseTo(HELIX_RADIUS * Math.sqrt(3), PRECISION);
  expect(origin.y).toBeCloseTo(-3 * HELIX_RADIUS, PRECISION);
  expect(origin.z).toBe(0);
});

test("calculate adjacent square helices has right distance from each other", () => {
  const first = helixOrigin("square", 0, 0);
  const second = helixOrigin("square", 0, 1);

  expect(second.x - first.x).toBeCloseTo(2.25, PRECISION);
  expect(first.y).toBeCloseTo(second.y, PRECISION);
});

test("honeycomb positions alternate vertical offset across columns", () => {
  const h1 = helixOrigin("honeycomb", 0, 0);
  const h2 = helixOrigin("honeycomb", 0, 1);
  const h3 = helixOrigin("honeycomb", 0, 2);

  expect(h1.y).toBeCloseTo(0, PRECISION);
  expect(h2.y).toBeCloseTo(-HELIX_RADIUS, PRECISION);
  expect(h3.y).toBeCloseTo(0, PRECISION);
});

test("odd honeycomb position is shifted down by one radius", () => {
  const even = helixOrigin("honeycomb", 2, 2);
  const odd = helixOrigin("honeycomb", 2, 3);

  expect(even.y).toBeCloseTo(-2 * 3 * HELIX_RADIUS, PRECISION);
  expect(odd.y).toBeCloseTo(-(2 * 3 * HELIX_RADIUS + HELIX_RADIUS), PRECISION);
});

test.each([
  // row, col, expected x, expected y
  [1, 0, 0, -4 * HELIX_RADIUS],
  [1, 1, HELIX_RADIUS * Math.sqrt(3), -3 * HELIX_RADIUS],
  [1, 2, 2 * HELIX_RADIUS * Math.sqrt(3), -4 * HELIX_RADIUS],

  [2, 0, 0, -6 * HELIX_RADIUS],
  [2, 1, HELIX_RADIUS * Math.sqrt(3), -7 * HELIX_RADIUS],
  [2, 2, 2 * HELIX_RADIUS * Math.sqrt(3), -6 * HELIX_RADIUS],
  [2, 3, 3 * HELIX_RADIUS * Math.sqrt(3), -7 * HELIX_RADIUS],
])("calculates honeycom origin at row %i col %i", (row, col, expectedX, expectedY) => {
  const origin = helixOrigin("honeycomb", row, col);

  expect(origin.x).toBeCloseTo(expectedX, PRECISION);
  expect(origin.y).toBeCloseTo(expectedY, PRECISION);
  expect(origin.z).toBe(0);
});

//////////////////////////////////
//      designBounds tests      //
//////////////////////////////////

const PAD_FAC = 1 + BOUNDS_PADDING;

const emptyDesign: Design = {
  lattice: "square",
  helices: [],
  strands: [],
  insertions: [],
  deletions: [],
};

test("bounds of a 2x2 square bundle are the origins, plus padding", () => {
  const design: Design = {
    ...emptyDesign,
    helices: [
      { id: 0, row: 0, col: 0, numPositions: 32 },
      { id: 1, row: 0, col: 1, numPositions: 32 },
      { id: 2, row: 1, col: 1, numPositions: 32 },
      { id: 3, row: 1, col: 0, numPositions: 32 },
    ],
  };
  const r = HELIX_RADIUS;
  const bounds = designBounds(design);

  expect(bounds.botLeftCorner.x).toBeCloseTo(PAD_FAC * -r, PRECISION);
  expect(bounds.botLeftCorner.y).toBeCloseTo(-2 * r - PAD_FAC * r, PRECISION);
  expect(bounds.topRightCorner.x).toBeCloseTo(2 * r + PAD_FAC * r, PRECISION);
  expect(bounds.topRightCorner.y).toBeCloseTo(PAD_FAC * r, PRECISION);
  expect(bounds.botLeftCorner.z).toBe(0);
  expect(bounds.topRightCorner.z).toBe(0);
});

test("bounds of a single helix are a square of side length = helix diameter + padding", () => {
  const design: Design = {
    ...emptyDesign,
    helices: [{ id: 0, row: 0, col: 0, numPositions: 32 }],
  };
  const bounds = designBounds(design);

  expect(bounds.topRightCorner.x - bounds.botLeftCorner.x).toBeCloseTo(
    2 * PAD_FAC * HELIX_RADIUS,
    PRECISION,
  );
  expect(bounds.topRightCorner.y - bounds.botLeftCorner.y).toBeCloseTo(
    2 * PAD_FAC * HELIX_RADIUS,
    PRECISION,
  );
});

test("bounds of the 6-helix honeycomb bundle span cols 1..3 and rows 0..1", () => {
  const design: Design = {
    ...emptyDesign,
    lattice: "honeycomb",
    helices: [
      { id: 0, row: 0, col: 2, numPositions: 84 },
      { id: 1, row: 0, col: 1, numPositions: 84 },
      { id: 2, row: 1, col: 1, numPositions: 84 },
      { id: 3, row: 1, col: 2, numPositions: 84 },
      { id: 4, row: 1, col: 3, numPositions: 84 },
      { id: 5, row: 0, col: 3, numPositions: 84 },
    ],
  };
  const r = HELIX_RADIUS;
  const bounds = designBounds(design);

  // x: col 1 to col 3 at r*sqrt(3) per column; y: (0,2) is even parity at 0, (1,2) is odd at -4r
  expect(bounds.botLeftCorner.x).toBeCloseTo(r * Math.sqrt(3) - PAD_FAC * r, PRECISION);
  expect(bounds.topRightCorner.x).toBeCloseTo(3 * r * Math.sqrt(3) + PAD_FAC * r, PRECISION);
  expect(bounds.botLeftCorner.y).toBeCloseTo(-4 * r - PAD_FAC * r, PRECISION);
  expect(bounds.topRightCorner.y).toBeCloseTo(PAD_FAC * r, PRECISION);
});

test("bounds do not depend on helix order or on helices starting at row 0 col 0", () => {
  const helices = [
    { id: 0, row: 12, col: 10, numPositions: 32 },
    { id: 1, row: 13, col: 9, numPositions: 32 },
  ];
  const forward = designBounds({ ...emptyDesign, helices });
  const reversed = designBounds({ ...emptyDesign, helices: helices.toReversed() });
  const r = HELIX_RADIUS;

  expect(reversed).toEqual(forward);
  expect(forward.botLeftCorner.x).toBeCloseTo(9 * 2 * r - PAD_FAC * r, PRECISION);
  expect(forward.topRightCorner.y).toBeCloseTo(-12 * 2 * r + PAD_FAC * r, PRECISION);
});

test("bounds ignore helix length", () => {
  const short = designBounds({
    ...emptyDesign,
    helices: [{ id: 0, row: 0, col: 0, numPositions: 32 }],
  });
  const long = designBounds({
    ...emptyDesign,
    helices: [{ id: 0, row: 0, col: 0, numPositions: 320 }],
  });

  expect(long).toEqual(short);
});

test("bounds of a design with no helices throws", () => {
  expect(() => designBounds(emptyDesign)).toThrow(/no helices/);
});

//////////////////////////////////
//      basePosition tests      //
//////////////////////////////////

const helixAtOrigin: Helix = { id: 0, row: 0, col: 0, numPositions: 32 };

test("base sits on the helix axis", () => {
  const p = basePosition("square", helixAtOrigin, 0);

  expect(p.x).toBeCloseTo(0, PRECISION);
  expect(p.y).toBeCloseTo(0, PRECISION);
});

test("indexToZ runs one rise per base towards -z", () => {
  expect(indexToZ(0)).toBeCloseTo(0, PRECISION);
  expect(indexToZ(1)).toBeCloseTo(-RISE_PER_BASE, PRECISION);
  expect(indexToZ(2.5)).toBeCloseTo(-2.5 * RISE_PER_BASE, PRECISION);
  expect(Math.sign(indexToZ(1))).toBe(Z_DIRECTION);
});

test("base z is centred on its index", () => {
  expect(basePosition("square", helixAtOrigin, 0).z).toBeCloseTo(-0.5 * RISE_PER_BASE, PRECISION);
  expect(basePosition("square", helixAtOrigin, 10).z).toBeCloseTo(-10.5 * RISE_PER_BASE, PRECISION);
});

test("consecutive bases are one rise apart, with higher indices towards -z", () => {
  const a = basePosition("square", helixAtOrigin, 3);
  const b = basePosition("square", helixAtOrigin, 4);

  expect(b.z - a.z).toBeCloseTo(-RISE_PER_BASE, PRECISION);
});

test("base position follows the helix origin", () => {
  const helix: Helix = { id: 5, row: 1, col: 2, numPositions: 84 };
  const origin = helixOrigin("honeycomb", 1, 2);
  const p = basePosition("honeycomb", helix, 20);

  expect(p.x).toBeCloseTo(origin.x, PRECISION);
  expect(p.y).toBeCloseTo(origin.y, PRECISION);
});

test("base position throws when the index is outside the helix", () => {
  expect(() => basePosition("square", helixAtOrigin, -1)).toThrow();
  expect(() => basePosition("square", helixAtOrigin, 32)).toThrow();
});

////////////////////////////////////////
//      strandBasePosition tests      //
////////////////////////////////////////

test("strand base sits off the axis by the offset fraction of the radius", () => {
  const axis = basePosition("square", helixAtOrigin, 4);
  const p = strandBasePosition("square", helixAtOrigin, 4, true);

  const dist = Math.hypot(p.x - axis.x, p.y - axis.y);
  expect(dist).toBeCloseTo(HELIX_RADIUS * STRAND_OFFSET_FRACTION, PRECISION);
  expect(p.z).toBeCloseTo(axis.z, PRECISION);
});

test("forward and reverse strands sit on opposite sides of the axis", () => {
  const axis = basePosition("square", helixAtOrigin, 4);
  const fwd = strandBasePosition("square", helixAtOrigin, 4, true);
  const rev = strandBasePosition("square", helixAtOrigin, 4, false);

  expect(fwd.x - axis.x).toBeCloseTo(-(rev.x - axis.x), PRECISION);
  expect(fwd.y - axis.y).toBeCloseTo(-(rev.y - axis.y), PRECISION);
  expect(Math.hypot(fwd.x - rev.x, fwd.y - rev.y)).toBeGreaterThan(0);
});

test("strand base stays inside the helix", () => {
  const axis = basePosition("honeycomb", helixAtOrigin, 0);
  const p = strandBasePosition("honeycomb", helixAtOrigin, 0, false);

  expect(Math.hypot(p.x - axis.x, p.y - axis.y)).toBeLessThan(HELIX_RADIUS);
});

//////////////////////////////////
//     strandSegments tests     //
//////////////////////////////////

test("strandSegments works with simple forward strand", () => {
  const strand: Strand = {
    id: 0,
    type: "scaffold",
    circular: false,
    domains: [
      {
        helixId: 0,
        start: 0,
        end: 3,
        forward: true,
      },
    ],
    crossovers: [],
  };

  const design: Design = {
    lattice: "square",
    helices: [{ id: 0, row: 0, col: 0, numPositions: 32 }],
    strands: [strand],
    insertions: [],
    deletions: [],
  };

  const points = [0, 1, 2, 3].map((i) =>
    strandBasePosition("square", { id: 0, row: 0, col: 0, numPositions: 32 }, i, true),
  );
  const expected = [0, 1, 2].map((i) => ({
    from: points[i],
    to: points[i + 1],
    isJump: false,
    isDeletion: false,
    crossover: null,
  }));

  expect(strandSegments(design, strand)).toEqual({
    segments: expected,
    insertedPoints: [],
    threePrimeEnd: points[3],
  });
});

const runsHelix: Helix = { id: 0, row: 0, col: 0, numPositions: 32 };

// a single-domain strand on runsHelix covering indices 0..5
function runsStrand(forward: boolean): Strand {
  return {
    id: 0,
    type: "scaffold",
    circular: false,
    domains: [{ helixId: 0, start: 0, end: 5, forward }],
    crossovers: [],
  };
}

function runsDesign(
  strand: Strand,
  insertions: Design["insertions"],
  deletions: Design["deletions"],
): Design {
  return {
    lattice: "square",
    helices: [runsHelix, { id: 1, row: 0, col: 1, numPositions: 32 }],
    strands: [strand],
    insertions,
    deletions,
  };
}

// expected strand positions on runsHelix for the given indices
function runsPoints(indices: number[], forward = true) {
  return indices.map((i) => strandBasePosition("square", runsHelix, i, forward));
}

// expected segments on runsHelix for a strand passing through the given indices in order
// a segment is a deletion segment when the index at either end is in deleted
function runsSegments(indices: number[], forward = true, deleted: number[] = []) {
  const points = runsPoints(indices, forward);
  return points.slice(1).map((to, i) => ({
    from: points[i],
    to,
    isJump: false,
    isDeletion: deleted.includes(indices[i]) || deleted.includes(indices[i + 1]),
    crossover: null,
  }));
}

test("strandSegments marks the segments into and out of a deletion", () => {
  const strand = runsStrand(true);
  const design = runsDesign(strand, [], [{ helixId: 0, index: 2 }]);

  const geometry = strandSegments(design, strand);
  expect(geometry).toEqual({
    segments: runsSegments([0, 1, 2, 3, 4, 5], true, [2]),
    insertedPoints: [],
    threePrimeEnd: runsPoints([5])[0],
  });
  expect(geometry.segments.map((s) => s.isDeletion)).toEqual([false, true, true, false, false]);
});

test("strandSegments marks deletions at the ends of a strand", () => {
  const strand = runsStrand(true);
  const design = runsDesign(
    strand,
    [],
    [
      { helixId: 0, index: 0 },
      { helixId: 0, index: 5 },
    ],
  );

  const { segments, threePrimeEnd } = strandSegments(design, strand);
  expect(segments).toEqual(runsSegments([0, 1, 2, 3, 4, 5], true, [0, 5]));
  expect(segments.map((s) => s.isDeletion)).toEqual([true, false, false, false, true]);
  // the 3' end moves back to the last base that is not deleted
  expect(threePrimeEnd).toEqual(runsPoints([4])[0]);
});

test("strandSegments marks every segment along a run of adjacent deletions", () => {
  const strand = runsStrand(true);
  const design = runsDesign(
    strand,
    [],
    [
      { helixId: 0, index: 2 },
      { helixId: 0, index: 3 },
    ],
  );

  const { segments } = strandSegments(design, strand);
  expect(segments).toEqual(runsSegments([0, 1, 2, 3, 4, 5], true, [2, 3]));
  expect(segments.map((s) => s.isDeletion)).toEqual([false, true, true, true, false]);
});

test("strandSegments marks a deletion on a reverse strand", () => {
  const strand = runsStrand(false);
  const design = runsDesign(strand, [], [{ helixId: 0, index: 2 }]);

  const { segments } = strandSegments(design, strand);
  expect(segments).toEqual(runsSegments([5, 4, 3, 2, 1, 0], false, [2]));
  expect(segments.map((s) => s.isDeletion)).toEqual([false, false, true, true, false]);
});

test("strandSegments ignores deletions on other helices", () => {
  const strand = runsStrand(true);
  const design = runsDesign(strand, [], [{ helixId: 1, index: 2 }]);

  expect(strandSegments(design, strand).segments).toEqual(runsSegments([0, 1, 2, 3, 4, 5]));
});

test("strandSegments marks every segment when every base is deleted", () => {
  const strand = runsStrand(true);
  const design = runsDesign(
    strand,
    [],
    [0, 1, 2, 3, 4, 5].map((index) => ({ helixId: 0, index })),
  );

  expect(strandSegments(design, strand)).toEqual({
    segments: runsSegments([0, 1, 2, 3, 4, 5], true, [0, 1, 2, 3, 4, 5]),
    insertedPoints: [],
    threePrimeEnd: null,
  });
});

test("strandSegments reports insertions as points without breaking the strand", () => {
  const strand = runsStrand(true);
  const design = runsDesign(strand, [{ helixId: 0, index: 3, count: 2 }], []);

  expect(strandSegments(design, strand)).toEqual({
    segments: runsSegments([0, 1, 2, 3, 4, 5]),
    insertedPoints: runsPoints([3]),
    threePrimeEnd: runsPoints([5])[0],
  });
});

test("strandSegments reports insertions in strand order", () => {
  const strand = runsStrand(false);
  const design = runsDesign(
    strand,
    [
      { helixId: 0, index: 1, count: 1 },
      { helixId: 0, index: 4, count: 1 },
    ],
    [],
  );

  expect(strandSegments(design, strand).insertedPoints).toEqual(runsPoints([4, 1], false));
});

test("strandSegments ignores insertions the strand does not pass through", () => {
  const strand = runsStrand(true);
  const design = runsDesign(
    strand,
    [
      { helixId: 1, index: 3, count: 1 },
      { helixId: 0, index: 10, count: 1 },
    ],
    [],
  );

  expect(strandSegments(design, strand).insertedPoints).toEqual([]);
});

test("strandSegments handles an insertion and a deletion on the same strand", () => {
  const strand = runsStrand(true);
  const design = runsDesign(
    strand,
    [{ helixId: 0, index: 4, count: 1 }],
    [{ helixId: 0, index: 2 }],
  );

  expect(strandSegments(design, strand)).toEqual({
    segments: runsSegments([0, 1, 2, 3, 4, 5], true, [2]),
    insertedPoints: runsPoints([4]),
    threePrimeEnd: runsPoints([5])[0],
  });
});

test("strandSegments never marks a jump, even when the base on either side of it is deleted", () => {
  // helix 0 forward 0..2, then across to helix 1 and back along it 2..0
  const strand: Strand = {
    id: 0,
    type: "scaffold",
    circular: false,
    domains: [
      { helixId: 0, start: 0, end: 2, forward: true },
      { helixId: 1, start: 0, end: 2, forward: false },
    ],
    crossovers: [],
  };

  const jumps = (deletions: Design["deletions"]) =>
    strandSegments(runsDesign(strand, [], deletions), strand).segments.filter((s) => s.isJump);

  const allDeletions = [
    [],
    [{ helixId: 0, index: 2 }],
    [{ helixId: 1, index: 2 }],
    // a deletion away from the jump
    [{ helixId: 1, index: 0 }],
  ];
  for (const deletions of allDeletions) {
    expect(jumps(deletions)).toEqual([
      {
        from: strandBasePosition("square", runsHelix, 2, true),
        to: strandBasePosition("square", { id: 1, row: 0, col: 1, numPositions: 32 }, 2, false),
        isJump: true,
        isDeletion: false,
        crossover: null,
      },
    ]);
  }
});

test("strandSegments throws error when given unknown helix", () => {
  const strand: Strand = {
    id: 0,
    type: "scaffold",
    circular: false,
    domains: [
      {
        helixId: 1,
        start: 0,
        end: 9,
        forward: true,
      },
    ],
    crossovers: [],
  };

  const design: Design = {
    lattice: "square",
    helices: [{ id: 0, row: 0, col: 0, numPositions: 32 }],
    strands: [strand],
    insertions: [],
    deletions: [],
  };

  expect(() => strandSegments(design, strand)).toThrow("Strand 0 refers to unknown helix 1");
});

//////////////////////////////////
//     parseSequence tests      //
//////////////////////////////////
test("parseSequence parses a valid DNA sequence", () => {
  expect(parseSequence("ACGTT")).toEqual(["A", "C", "G", "T", "T"]);
});

test("parseSequence converts lowercase bases a valid DNA sequence", () => {
  expect(parseSequence("acgtt")).toEqual(["A", "C", "G", "T", "T"]);
  expect(parseSequence("ACgtT")).toEqual(["A", "C", "G", "T", "T"]);
});

test("parseSequence removes extra whitespace", () => {
  expect(parseSequence("AC GT\nA")).toEqual(["A", "C", "G", "T", "A"]);
});

test("parseSequence throws for an invalid DNA base", () => {
  expect(() => parseSequence("ACDD")).toThrow("Invalid DNA base: D");
});

//////////////////////////////////
//   getScaffoldLength tests    //
//////////////////////////////////

test("getScaffoldLength counts scaffold domain bases", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 9,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  expect(getScaffoldLength(design, 0)).toBe(10);
});

test("getScaffoldLength with complex domains, insertions and deletions", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 9,
            forward: true,
          },
          {
            helixId: 1,
            start: 5,
            end: 9,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [
      {
        helixId: 0,
        index: 4,
        count: 2,
      },
    ],
    deletions: [
      {
        helixId: 1,
        index: 8,
      },
    ],
  };

  expect(getScaffoldLength(design, 0)).toBe(16);
});

//////////////////////////////////
//   createScaffoldSeq tests    //
//////////////////////////////////
const sequenceTestDesign: Design = {
  lattice: "square",
  helices: [],
  strands: [
    {
      id: 0,
      type: "scaffold",
      circular: false,
      domains: [
        {
          helixId: 0,
          start: 0,
          end: 9,
          forward: true,
        },
      ],
      crossovers: [],
    },
  ],
  insertions: [],
  deletions: [],
};

test("createScaffoldSeq creates a valid scaffold sequence", () => {
  expect(createScaffoldSeq("ACGTACGTAC", 0, sequenceTestDesign, 0)).toEqual({
    sequence: ["A", "C", "G", "T", "A", "C", "G", "T", "A", "C"],
    startingPoint: 0,
  });
});

test("createScaffoldSeq accepts a valid scaffold sequence longer that the scaffold", () => {
  expect(createScaffoldSeq("ACGTACGTACTTT", 0, sequenceTestDesign, 0)).toEqual({
    sequence: ["A", "C", "G", "T", "A", "C", "G", "T", "A", "C", "T", "T", "T"],
    startingPoint: 0,
  });
});

test("createScaffoldSeq rejects a sequence shorter than scaffold", () => {
  expect(() => createScaffoldSeq("ACGT", 0, sequenceTestDesign, 0)).toThrow(
    "Scaffold sequence is too short: requires 10 bases, but only 4 were provided",
  );
});

test("createScaffoldSeq rejects an invalid starting point", () => {
  expect(() => createScaffoldSeq("ACGTACGTAC", 10, sequenceTestDesign, 0)).toThrow(
    "Starting point is outside the sequence",
  );
});

test("createScaffoldSeq rejects an an empty sequence", () => {
  expect(() => createScaffoldSeq("", 0, sequenceTestDesign, 0)).toThrow(
    "DNA sequence cannot be empty",
  );
});

//////////////////////////////////
//    getScaffoldRoute tests    //
//////////////////////////////////
test("getScaffoldRoute returns scaffold positions in forward order", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  expect(getScaffoldRoute(design, design.strands[0])).toEqual([
    { helixId: 0, index: 0, insertionOffset: 0 },
    { helixId: 0, index: 1, insertionOffset: 0 },
    { helixId: 0, index: 2, insertionOffset: 0 },
  ]);
});

test("getScaffoldRoute returns scaffold positions in revserse order", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: false,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  expect(getScaffoldRoute(design, design.strands[0])).toEqual([
    { helixId: 0, index: 2, insertionOffset: 0 },
    { helixId: 0, index: 1, insertionOffset: 0 },
    { helixId: 0, index: 0, insertionOffset: 0 },
  ]);
});

test("getScaffoldRoute with inserted scaffold bases", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [
      {
        helixId: 0,
        index: 1,
        count: 2,
      },
    ],
    deletions: [],
  };

  expect(getScaffoldRoute(design, design.strands[0])).toEqual([
    { helixId: 0, index: 0, insertionOffset: 0 },
    { helixId: 0, index: 1, insertionOffset: 0 },
    { helixId: 0, index: 1, insertionOffset: 1 },
    { helixId: 0, index: 1, insertionOffset: 2 },
    { helixId: 0, index: 2, insertionOffset: 0 },
  ]);
});

test("getScaffoldRoute with deleted scaffold bases", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [
      {
        helixId: 0,
        index: 1,
      },
    ],
  };

  expect(getScaffoldRoute(design, design.strands[0])).toEqual([
    { helixId: 0, index: 0, insertionOffset: 0 },
    { helixId: 0, index: 2, insertionOffset: 0 },
  ]);
});

//////////////////////////////////
//   assignScaffoldSeq tests    //
//////////////////////////////////
test("assignScaffoldSeq assigns base with required starting point", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  const scaffoldSequence = createScaffoldSeq("ACGT", 1, design, 0);

  expect(assignScaffoldSeq(design, design.strands[0], scaffoldSequence)).toEqual({
    strandId: 0,
    unassigned: [],
    truncated: false,
    bases: [
      { type: "scaffold", helixId: 0, index: 0, insertionOffset: 0, base: "C" },
      { type: "scaffold", helixId: 0, index: 1, insertionOffset: 0, base: "G" },
      { type: "scaffold", helixId: 0, index: 2, insertionOffset: 0, base: "T" },
    ],
  });
});

test("assignScaffoldSeq assigns base wrap around the scaffold sequence", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  const scaffoldSequence = createScaffoldSeq("ACGT", 3, design, 0);

  expect(assignScaffoldSeq(design, design.strands[0], scaffoldSequence)).toEqual({
    strandId: 0,
    unassigned: [],
    truncated: false,
    bases: [
      { type: "scaffold", helixId: 0, index: 0, insertionOffset: 0, base: "T" },
      { type: "scaffold", helixId: 0, index: 1, insertionOffset: 0, base: "A" },
      { type: "scaffold", helixId: 0, index: 2, insertionOffset: 0, base: "C" },
    ],
  });
});

//////////////////////////////////
//      partingBase tests       //
//////////////////////////////////
test("pairingBase returns the complementary DNA base", () => {
  expect(pairingBase("A")).toBe("T");
  expect(pairingBase("T")).toBe("A");
  expect(pairingBase("C")).toBe("G");
  expect(pairingBase("G")).toBe("C");
});

//////////////////////////////////
//    assignStaples tests       //
//////////////////////////////////
test("assignStaples assigns bases in staple routing oder", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: true,
          },
        ],
        crossovers: [],
      },
      {
        id: 1,
        type: "staple",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 2,
            forward: false,
          },
        ],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  const scaffoldStrand: AssignedScaffoldStrand = {
    strandId: 0,
    unassigned: [],
    truncated: false,
    bases: [
      {
        type: "scaffold",
        helixId: 0,
        index: 0,
        insertionOffset: 0,
        base: "A",
      },
      {
        type: "scaffold",
        helixId: 0,
        index: 1,
        insertionOffset: 0,
        base: "C",
      },
      {
        type: "scaffold",
        helixId: 0,
        index: 2,
        insertionOffset: 0,
        base: "G",
      },
    ],
  };

  expect(assignStaples(design, [scaffoldStrand])).toEqual([
    {
      strandId: 1,
      bases: [
        {
          type: "paired",
          helixId: 0,
          index: 2,
          insertionOffset: 0,
          base: "C",
        },
        {
          type: "paired",
          helixId: 0,
          index: 1,
          insertionOffset: 0,
          base: "G",
        },
        {
          type: "paired",
          helixId: 0,
          index: 0,
          insertionOffset: 0,
          base: "T",
        },
      ],
    },
  ]);
});

//////////////////////////////////
//     helixIntervals tests     //
//////////////////////////////////
function intervalDesign(domains: Strand["domains"]): Design {
  return {
    lattice: "square",
    helices: [
      { id: 0, row: 0, col: 0, numPositions: 6 },
      { id: 1, row: 0, col: 1, numPositions: 6 },
    ],
    strands: domains.map((domain, i) => ({
      id: i,
      type: "staple",
      circular: false,
      domains: [domain],
      crossovers: [],
    })),
    insertions: [],
    deletions: [],
  };
}

test("helixIntervals returns runs covered in both directions", () => {
  const intervals = helixIntervals(
    intervalDesign([
      { helixId: 0, start: 0, end: 5, forward: true },
      { helixId: 0, start: 0, end: 0, forward: false },
      { helixId: 0, start: 2, end: 3, forward: false },
    ]),
  );

  expect(intervals.get(0)).toEqual([
    { start: 0, end: 0 },
    { start: 2, end: 3 },
  ]);
});

test("helixIntervals closes a run that reaches the last position", () => {
  const intervals = helixIntervals(
    intervalDesign([
      { helixId: 0, start: 0, end: 5, forward: true },
      { helixId: 0, start: 3, end: 5, forward: false },
    ]),
  );

  expect(intervals.get(0)).toEqual([{ start: 3, end: 5 }]);
});

test("helixIntervals leaves out helices covered in one direction only", () => {
  const intervals = helixIntervals(
    intervalDesign([
      { helixId: 0, start: 0, end: 5, forward: true },
      { helixId: 0, start: 0, end: 5, forward: false },
      { helixId: 1, start: 0, end: 5, forward: true },
    ]),
  );

  expect([...intervals.keys()]).toEqual([0]);
});

test("helixIntervals clamps a domain past the end of the helix", () => {
  const intervals = helixIntervals(
    intervalDesign([
      { helixId: 0, start: 4, end: 10, forward: true },
      { helixId: 0, start: 4, end: 10, forward: false },
    ]),
  );

  expect(intervals.get(0)).toEqual([{ start: 4, end: 5 }]);
});

test("helixIntervals throws on an unknown helix", () => {
  expect(() =>
    helixIntervals(intervalDesign([{ helixId: 7, start: 0, end: 1, forward: true }])),
  ).toThrow("unknown helix 7");
});
