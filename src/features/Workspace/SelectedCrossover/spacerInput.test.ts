import { describe, expect, test } from "vitest";

import { defaultSpacerHint, preloadSpacerInput, resolveSpacer, spacersMatch } from "./spacerInput";

describe("resolveSpacer", () => {
  test("no sequence", () => {
    const expected = {
      ok: true,
      spacer: 3,
      length: 3,
      fromSequence: false,
    };

    expect(resolveSpacer("", 3)).toEqual(expected);
  });

  test("no number", () => {
    const expected = {
      ok: false,
      error: null,
    };

    expect(resolveSpacer("", "")).toEqual(expected);
  });

  test("bases provided", () => {
    const expected = {
      ok: true,
      spacer: ["A", "T", "A", "T"],
      length: 4,
      fromSequence: true,
    };

    expect(resolveSpacer("ATAT", 10)).toEqual(expected);
  });
});

describe("spacersMatch", () => {
  test("same sequences -> true", () => {
    expect(
      spacersMatch(
        [
          { strandType: "staple", spacer: ["T", "T"] },
          { strandType: "staple", spacer: ["T", "T"] },
        ],
        ["T", "T"],
      ),
    ).toBe(true);
  });

  test("same length -> true", () => {
    expect(spacersMatch([{ strandType: "staple", spacer: ["T", "T"] }], 2)).toBe(true);
  });

  test("current is empty -> false", () => {
    expect(spacersMatch([], [])).toBe(false);
    expect(spacersMatch([], 0)).toBe(false);
  });

  test("different lengths -> false", () => {
    expect(spacersMatch([{ strandType: "staple", spacer: ["T"] }], ["T", "T"])).toBe(false);
    expect(spacersMatch([{ strandType: "staple", spacer: ["T", "T"] }], ["T"])).toBe(false);
  });

  test("different bases -> false", () => {
    expect(spacersMatch([{ strandType: "staple", spacer: ["T", "A"] }], ["T", "T"])).toBe(false);
  });

  test("only some spacers in current match -> false", () => {
    expect(
      spacersMatch(
        [
          { strandType: "staple", spacer: ["T", "T"] },
          { strandType: "staple", spacer: ["T", "A"] },
        ],
        ["T", "T"],
      ),
    ).toBe(false);
  });

  test("length mismatch when comparing with number -> false", () => {
    expect(spacersMatch([{ strandType: "staple", spacer: ["T", "T"] }], 3)).toBe(false);
  });
});

describe("preloadSpacerInput", () => {
  const blank = { count: "", sequence: "" };

  test("nothing selected -> blank", () => {
    expect(preloadSpacerInput([])).toEqual(blank);
  });

  test("no spacer -> blank", () => {
    expect(preloadSpacerInput([{ strandType: "staple", spacer: [] }])).toEqual(blank);
  });

  test("default fills on every strand -> count", () => {
    expect(
      preloadSpacerInput([
        { strandType: "scaffold", spacer: ["N", "N"] },
        { strandType: "staple", spacer: ["T", "T"] },
      ]),
    ).toEqual({ count: 2, sequence: "" });
  });

  test("T's on a scaffold are not a default fill -> sequence", () => {
    expect(
      preloadSpacerInput([
        { strandType: "scaffold", spacer: ["T", "T"] },
        { strandType: "staple", spacer: ["T", "T"] },
      ]),
    ).toEqual({ count: 0, sequence: "TT" });
  });

  test("shared typed sequence -> sequence", () => {
    expect(
      preloadSpacerInput([
        { strandType: "staple", spacer: ["A", "C"] },
        { strandType: "scaffold", spacer: ["A", "C"] },
      ]),
    ).toEqual({ count: 0, sequence: "AC" });
  });

  test("different sequences -> blank", () => {
    expect(
      preloadSpacerInput([
        { strandType: "staple", spacer: ["A", "C"] },
        { strandType: "staple", spacer: ["A", "G"] },
      ]),
    ).toEqual(blank);
  });

  test("mixed N and typed bases cannot be shown -> blank", () => {
    expect(preloadSpacerInput([{ strandType: "scaffold", spacer: ["N", "A"] }])).toEqual(blank);
  });
});

describe("defaultSpacerHint", () => {
  test("no count -> optional hint for the selected strand types", () => {
    expect(defaultSpacerHint(["scaffold", "staple"], "")).toBe(
      "(Optional) Filled from the scaffold sequence on scaffold, T's on staples",
    );
    expect(defaultSpacerHint(["scaffold"], 0)).toBe("(Optional) Filled from the scaffold sequence");
    expect(defaultSpacerHint(["staple"], -1)).toBe("(Optional) Defaults to T's");
  });

  test("single strand type shows up to 20 bases", () => {
    expect(defaultSpacerHint(["staple"], 3)).toBe("TTT");
    expect(defaultSpacerHint(["scaffold"], 20)).toBe("N".repeat(20));
    expect(defaultSpacerHint(["scaffold"], 21)).toBe(`${"N".repeat(20)}...`);
  });

  test("both strand types show up to 8 bases each", () => {
    expect(defaultSpacerHint(["scaffold", "staple"], 8)).toBe(
      `${"N".repeat(8)} on scaffold, ${"T".repeat(8)} on staples`,
    );
    expect(defaultSpacerHint(["scaffold", "staple"], 9)).toBe(
      `${"N".repeat(8)}... on scaffold, ${"T".repeat(8)}... on staples`,
    );
  });
});

describe("resolveSpacer edge cases", () => {
  test("a count of 0 is a valid empty spacer", () => {
    expect(resolveSpacer("", 0)).toEqual({ ok: true, spacer: 0, length: 0, fromSequence: false });
  });

  test.each([-1, 2.5, Number.NaN, "3", "-", "1."])("count %j is not usable yet", (count) => {
    expect(resolveSpacer("", count)).toEqual({ ok: false, error: null });
  });

  test("lowercase and whitespace in the sequence are cleaned up", () => {
    expect(resolveSpacer(" a t\n", 0)).toEqual({
      ok: true,
      spacer: ["A", "T"],
      length: 2,
      fromSequence: true,
    });
  });

  test("N cannot be typed into a sequence", () => {
    expect(resolveSpacer("ANA", 0)).toEqual({ ok: false, error: "Invalid DNA base: N" });
  });

  test("a whitespace-only sequence falls back to the count", () => {
    expect(resolveSpacer("   ", 2)).toEqual({
      ok: true,
      spacer: 2,
      length: 2,
      fromSequence: false,
    });
  });
});

describe("spacersMatch edge cases", () => {
  test("a count matches N's on a scaffold and T's on a staple", () => {
    expect(
      spacersMatch(
        [
          { strandType: "scaffold", spacer: ["N", "N"] },
          { strandType: "staple", spacer: ["T", "T"] },
        ],
        2,
      ),
    ).toBe(true);
  });

  test("T's on a scaffold do not match a count", () => {
    expect(spacersMatch([{ strandType: "scaffold", spacer: ["T", "T"] }], 2)).toBe(false);
  });

  test("a count of 0 matches an empty spacer", () => {
    expect(spacersMatch([{ strandType: "staple", spacer: [] }], 0)).toBe(true);
  });
});
