import { describe, expect, test } from "vitest";

import type { Base } from "./design";
import { countScaffoldFill, defaultSpacerBase, resolveSpacerBases } from "./spacer";

describe("defaultSpacerBase", () => {
  test("scaffold fills with N, staples with T", () => {
    expect(defaultSpacerBase("scaffold")).toBe("N");
    expect(defaultSpacerBase("staple")).toBe("T");
  });
});

describe("resolveSpacerBases", () => {
  test("a count fills with the strand type's default base", () => {
    expect(resolveSpacerBases("scaffold", 3)).toEqual(["N", "N", "N"]);
    expect(resolveSpacerBases("staple", 3)).toEqual(["T", "T", "T"]);
  });

  test("a count of 0 gives no bases", () => {
    expect(resolveSpacerBases("scaffold", 0)).toEqual([]);
  });

  test("given bases are returned as a copy", () => {
    const bases: Base[] = ["A", "C"];
    const resolved = resolveSpacerBases("scaffold", bases);

    expect(resolved).toEqual(["A", "C"]);
    expect(resolved).not.toBe(bases);
  });

  test.each([-1, 2.5, Number.NaN])("throws on invalid count %s", (count) => {
    expect(() => resolveSpacerBases("staple", count)).toThrow("Invalid spacer count");
  });
});

describe("countScaffoldFill", () => {
  test("counts only N bases", () => {
    expect(countScaffoldFill(["N", "A", "N", "T"])).toBe(2);
    expect(countScaffoldFill([])).toBe(0);
  });
});
