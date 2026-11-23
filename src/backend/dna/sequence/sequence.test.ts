import { describe, expect, test } from "vitest";

import type { Design, SequenceBase } from "../design";
import { PREDEFINED_SEQUENCE } from "./predefined";
import { assignScaffoldSeq, assignSeq, assignStaples, getStrandRoute } from "./sequenceAssignment";
import { getStapleEndpoints } from "./sequenceHelpers";
import {
  countUnpairedStapleBases,
  createScaffoldSeq,
  getScaffoldFillLength,
  getScaffoldLength,
  getUnpairedStapleBasesAfterSpacers,
  parseSequence,
} from "./sequenceValidation";
import type { AssignedStapleBase, AssignedStapleStrand } from "./types";

// Scaffold on helix 0 (index 0 to 3), staple paired with it going 3 to 0
function makeDesign(): Design {
  return {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [{ helixId: 0, start: 0, end: 3, forward: true }],
        crossovers: [],
      },
      {
        id: 1,
        type: "staple",
        circular: false,
        domains: [{ helixId: 0, start: 0, end: 3, forward: false }],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };
}

describe("validation", () => {
  test("parseSequence cleans spaces and lowercase", () => {
    expect(parseSequence(" ac\ngt ")).toEqual(["A", "C", "G", "T"]);
  });

  test("parseSequence rejects invalid bases", () => {
    expect(() => parseSequence("ACXG")).toThrow("Invalid DNA base: X");
  });

  test("createScaffoldSeq rejects a starting point outside the sequence", () => {
    expect(() => createScaffoldSeq("ACGT", 4, makeDesign(), 0)).toThrow("Starting point");
  });

  test("createScaffoldSeq rejects a sequence shorter than the scaffold", () => {
    expect(() => createScaffoldSeq("ACG", 0, makeDesign(), 0)).toThrow("too short");
  });

  test("createScaffoldSeq length includes insertions and deletions", () => {
    const design = makeDesign();
    design.insertions = [{ helixId: 0, index: 1, count: 2 }];
    design.deletions = [{ helixId: 0, index: 3 }];
    // 4 bases + 2 inserted - 1 deleted = 5
    expect(() => createScaffoldSeq("ACGT", 0, design, 0)).toThrow("requires 5 bases");
    expect(() => createScaffoldSeq("ACGTA", 0, design, 0)).not.toThrow();
  });
});

describe("route", () => {
  test("skips deletions and adds insertions", () => {
    const design = makeDesign();
    design.deletions = [{ helixId: 0, index: 2 }];
    design.insertions = [{ helixId: 0, index: 1, count: 1 }];

    const route = getStrandRoute(design, design.strands[0]);
    expect(route.map((p) => [p.index, p.insertionOffset])).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [3, 0],
    ]);
  });
});

describe("scaffold assignment", () => {
  test("follows the scaffold direction from the starting point and wraps", () => {
    const design = makeDesign();
    const scaffold = assignScaffoldSeq(design, design.strands[0], {
      sequence: ["A", "C", "G", "T", "G"],
      startingPoint: 3,
    });
    expect(scaffold.bases.map((b) => b.base).join("")).toBe("TGAC");
  });

  test("circular scaffold starts at domains[0]", () => {
    const design = makeDesign();

    design.strands = [
      {
        id: 0,
        type: "scaffold",
        circular: true,
        domains: [
          { helixId: 0, start: 0, end: 1, forward: true },
          { helixId: 1, start: 0, end: 1, forward: false },
        ],
        crossovers: [],
      },
    ];

    const scaffold = assignScaffoldSeq(design, design.strands[0], {
      sequence: ["A", "C", "G", "T"],
      startingPoint: 2,
    });
    // starts at helix 0 index 0(domains[0]) with sequence[2]= G
    expect(scaffold.bases[0]).toMatchObject({ helixId: 0, index: 0, base: "G" });
    expect(scaffold.bases.map((b) => b.base).join("")).toBe("GTAC");
  });
});

describe("staple assignment", () => {
  test("staple is complementary to the scaffold and written 5' to 3'", () => {
    const design = makeDesign();
    design.scaffoldSequences = { 0: { sequence: ["A", "A", "C", "G"], startingPoint: 0 } };

    const result = assignSeq(design);
    // scaffold is AACG, so staple read 5' to 3' is CGTT
    expect(result.stapleStrands[0].bases.map((b) => b.base).join("")).toBe("CGTT");
    //staples 5'  is at index 3 because it runs the opposite way to the scaffold
    expect(result.stapleStrands[0].bases[0]).toMatchObject({
      type: "paired",
      index: 3,
    });
  });

  test("staple bases with no scaffold are unresolved", () => {
    const design = makeDesign();
    // staple hangs past the scaffold at indexes 4 and 5
    design.strands[1].domains = [{ helixId: 0, start: 0, end: 5, forward: false }];
    design.scaffoldSequences = { 0: { sequence: ["A", "A", "C", "G"], startingPoint: 0 } };

    const result = assignSeq(design);
    expect(result.stapleStrands[0].bases.map((b) => b.base)).toEqual([
      null,
      null,
      "C",
      "G",
      "T",
      "T",
    ]);
  });

  test("inserted bases keep the correct order on a reverse staple", () => {
    const design = makeDesign();
    // 2-base insertion at index 1: scaffold 5'->3' is A C G T T T (6 nucleotides)
    design.insertions = [{ helixId: 0, index: 1, count: 2 }];
    design.scaffoldSequences = {
      0: { sequence: ["A", "C", "G", "T", "T", "T"], startingPoint: 0 },
    };

    const result = assignSeq(design);
    // staple is the reverse complement, so the inserted bases must appear reversed
    expect(result.stapleStrands[0].bases.map((b) => b.base).join("")).toBe("AAACGT");
  });

  test("throws if no scaffold sequence has been assigned", () => {
    expect(() => assignSeq(makeDesign())).toThrow("has not been assigned");
  });
});

describe("predefined scaffolds", () => {
  test("all predefined sequences only contain valid bases", () => {
    for (const sequence of Object.values(PREDEFINED_SEQUENCE)) {
      expect(() => parseSequence(sequence)).not.toThrow();
    }
  });
});

function makeCrossoverDesign(spacer: SequenceBase[]): Design {
  return {
    lattice: "square",
    helices: [],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          { helixId: 0, start: 0, end: 3, forward: true },
          { helixId: 1, start: 0, end: 3, forward: false },
        ],
        crossovers: [{ crossoverId: 0, afterDomainIndex: 0, spacer }],
      },
      {
        id: 1,
        type: "staple",
        circular: false,
        domains: [{ helixId: 1, start: 0, end: 3, forward: true }],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
    scaffoldSequences: {
      0: { sequence: ["A", "C", "G", "T", "A", "C", "G", "T"], startingPoint: 0 },
    },
  };
}

describe("getScaffoldFillLength", () => {
  test("counts N spacer bases across the scaffold's crossovers", () => {
    expect(getScaffoldFillLength(makeCrossoverDesign(["N", "A", "N"]), 0)).toBe(2);
  });

  test("is 0 with no N spacers", () => {
    expect(getScaffoldFillLength(makeCrossoverDesign(["A", "T"]), 0)).toBe(0);
  });

  test("throws for an unknown id or a staple id", () => {
    const design = makeCrossoverDesign([]);
    expect(() => getScaffoldFillLength(design, 99)).toThrow("not found");
    expect(() => getScaffoldFillLength(design, 1)).toThrow("not found");
  });
});

function unpaired(spacer: SequenceBase[]) {
  const design = makeCrossoverDesign(spacer);
  return countUnpairedStapleBases(design, design.strands[0], design.scaffoldSequences![0]);
}

describe("countUnpairedStapleBases", () => {
  test("no spacer: every staple base is paired", () => {
    expect(unpaired([])).toBe(0);
  });

  test("N spacers use up the sequence and leave stapled bases at the 3' end unpaired", () => {
    expect(unpaired(["N", "N"])).toBe(2);
  });

  test("fixed spacer bases do not use up the sequence", () => {
    expect(unpaired(["A", "C"])).toBe(0);
  });
});

describe("getUnpairedStapleBasesAfterSpacers", () => {
  const ref = { strandId: 0, crossoverId: 0 };

  test("a count adds N's, which unpair staple bases", () => {
    expect(getUnpairedStapleBasesAfterSpacers(makeCrossoverDesign([]), [ref], 2)).toEqual({
      before: 0,
      after: 2,
    });
  });

  test("fixed bases unpair nothing", () => {
    expect(getUnpairedStapleBasesAfterSpacers(makeCrossoverDesign([]), [ref], ["A", "C"])).toEqual({
      before: 0,
      after: 0,
    });
  });

  test("clearing an N spacer re-pairs the staple bases", () => {
    expect(getUnpairedStapleBasesAfterSpacers(makeCrossoverDesign(["N", "N"]), [ref], 0)).toEqual({
      before: 2,
      after: 0,
    });
  });

  test("crossovers that are not selected are left alone", () => {
    const otherStrand = { strandId: 1, crossoverId: 0 };
    expect(getUnpairedStapleBasesAfterSpacers(makeCrossoverDesign([]), [otherStrand], 2)).toEqual({
      before: 0,
      after: 0,
    });
  });

  test("no scaffold sequence assigned gives zero", () => {
    const design = makeCrossoverDesign([]);
    delete design.scaffoldSequences;
    expect(getUnpairedStapleBasesAfterSpacers(design, [ref], 2)).toEqual({ before: 0, after: 0 });
  });
});

function paired(index: number): AssignedStapleBase {
  return {
    type: "paired",
    helixId: 0,
    index,
    insertionOffset: 0,
    base: "A",
  };
}
function spacerBase(spacerIndex: number) {
  return {
    type: "spacer" as const,
    base: "T" as const,
    crossoverId: 0,
    spacerIndex,
    fromScaffold: false,
  };
}

describe("getStapleEndpoints", () => {
  test("returns the first and last paired bases, skipping spacers", () => {
    const staple: AssignedStapleStrand = {
      strandId: 1,
      bases: [spacerBase(0), paired(5), paired(6), spacerBase(1), paired(7), spacerBase(2)],
    };

    expect(getStapleEndpoints(staple)).toEqual({ start: paired(5), end: paired(7) });
  });

  test("a single paired base is both ends", () => {
    const staple: AssignedStapleStrand = { strandId: 1, bases: [paired(3)] };
    expect(getStapleEndpoints(staple)).toEqual({ start: paired(3), end: paired(3) });
  });

  test("throws when the staple has only spacers", () => {
    const staple: AssignedStapleStrand = { strandId: 4, bases: [spacerBase(0), spacerBase(1)] };
    expect(() => getStapleEndpoints(staple)).toThrow("Staple strand 4 has no routed bases");
  });
});

//////////////////////////////////
//          edge cases          //
//////////////////////////////////
function routeBases(design: Design, length?: number) {
  const scaffoldSequence = design.scaffoldSequences![0];
  const sequence =
    length === undefined
      ? scaffoldSequence
      : { ...scaffoldSequence, sequence: scaffoldSequence.sequence.slice(0, length) };
  return assignScaffoldSeq(design, design.strands[0], sequence);
}

describe("scaffold assignment with crossover spacers", () => {
  test("fixed spacer bases are inserted without using up the sequence", () => {
    const result = routeBases(makeCrossoverDesign(["G", "G"]));

    expect(result.bases.map((b) => b.base).join("")).toBe("ACGTGGACGT");
    expect(result.bases.filter((b) => b.type === "spacer").every((b) => !b.fromScaffold)).toBe(
      true,
    );
    expect(result.truncated).toBe(false);
    expect(result.unassigned).toEqual([]);
  });

  test("N spacers take their bases from the sequence and cut off the 3' end", () => {
    const result = routeBases(makeCrossoverDesign(["N", "N"]));

    expect(result.bases.map((b) => b.base).join("")).toBe("ACGTACGT");
    expect(result.bases.filter((b) => b.type === "spacer").map((b) => b.fromScaffold)).toEqual([
      true,
      true,
    ]);
    expect(result.truncated).toBe(true);
    expect(result.unassigned.map((p) => [p.helixId, p.index])).toEqual([
      [1, 1],
      [1, 0],
    ]);
  });

  test("a sequence exactly long enough for the route plus N spacers is not truncated", () => {
    const design = makeCrossoverDesign(["N", "N"]);
    design.scaffoldSequences![0].sequence = ["A", "C", "G", "T", "A", "C", "G", "T", "A", "C"];

    const result = routeBases(design);

    expect(result.truncated).toBe(false);
    expect(result.unassigned).toEqual([]);
    expect(result.bases).toHaveLength(10);
  });

  test("throws when the routed bases alone don't fit the sequence", () => {
    expect(() => routeBases(makeCrossoverDesign([]), 7)).toThrow("requires 8 bases");
  });

  test("staple spacers are emitted in the staple, scaffold spacers are not", () => {
    const design = makeCrossoverDesign(["G", "G"]);
    design.strands.push({
      id: 2,
      type: "staple",
      circular: false,
      domains: [
        { helixId: 0, start: 2, end: 3, forward: false },
        { helixId: 0, start: 0, end: 1, forward: false },
      ],
      crossovers: [{ crossoverId: 1, afterDomainIndex: 0, spacer: ["T", "T"] }],
    });
    const scaffold = routeBases(design);

    const staple = assignStaples(design, [scaffold]).find((s) => s.strandId === 2)!;

    // pairs with T,G then spacer T,T then C,A on helix 0
    expect(staple.bases.map((b) => b.base).join("")).toBe("ACTTGT");
  });

  test("staple bases past a truncated scaffold have no pair", () => {
    const design = makeCrossoverDesign(["N", "N"]);
    const staple = assignStaples(design, [routeBases(design)]).find((s) => s.strandId === 1)!;

    expect(staple.bases.map((b) => b.base)).toEqual([null, null, "A", "C"]);
  });
});

describe("insertions and deletions", () => {
  test("insertions and deletions off the scaffold don't change its length", () => {
    const design = makeDesign();
    design.insertions = [{ helixId: 5, index: 1, count: 2 }];
    design.deletions = [{ helixId: 0, index: 10 }];

    expect(getScaffoldLength(design, 0)).toBe(4);
  });

  test("an inserted base on a reverse domain comes before its position base, 5' to 3'", () => {
    const design = makeDesign();
    design.insertions = [{ helixId: 0, index: 1, count: 1 }];

    const route = getStrandRoute(design, design.strands[1]);
    expect(route.map((p) => [p.index, p.insertionOffset])).toEqual([
      [3, 0],
      [2, 0],
      [1, 1],
      [1, 0],
      [0, 0],
    ]);
  });
});

describe("sequence parsing", () => {
  test.each(["", "   ", "\n\t "])("blank input %j gives no bases", (input) => {
    expect(parseSequence(input)).toEqual([]);
  });

  test.each(["U", "N", "ACGTU", "AC-GT", "ÄCGT"])("rejects %j", (input) => {
    expect(() => parseSequence(input)).toThrow("Invalid DNA base");
  });

  test("createScaffoldSeq rejects a blank sequence", () => {
    expect(() => createScaffoldSeq("  \n ", 0, makeDesign(), 0)).toThrow("cannot be empty");
  });

  test("createScaffoldSeq rejects a negative starting point", () => {
    expect(() => createScaffoldSeq("ACGTACGT", -1, makeDesign(), 0)).toThrow(
      "Starting point is outside the sequence",
    );
  });

  test("createScaffoldSeq accepts the last base as the starting point", () => {
    expect(createScaffoldSeq("ACGT", 3, makeDesign(), 0).startingPoint).toBe(3);
  });

  test("createScaffoldSeq rejects an unknown id and a staple id", () => {
    expect(() => createScaffoldSeq("ACGT", 0, makeDesign(), 99)).toThrow("not found");
    expect(() => createScaffoldSeq("ACGT", 0, makeDesign(), 1)).toThrow("not found");
  });
});
