import { describe, expect, test } from "vitest";

import { convertCadnano, LatticeImportError } from "./convertCadnano";
import { parseCadnano } from "./parseCadnano";
import ambiguousJson from "./testData/ambiguous-honeycomb-6helix-672.json?raw";

describe("lattice selection", () => {
  test("converts an ambiguous caDNAno design using the selected lattice", () => {
    const file = parseCadnano(ambiguousJson, "ambiguous.json");

    expect(() => convertCadnano(file)).toThrow(LatticeImportError);

    const square = convertCadnano(file, "square");
    const honeycomb = convertCadnano(file, "honeycomb");

    expect(square.lattice).toBe("square");
    expect(honeycomb.lattice).toBe("honeycomb");
    expect(square.helices).toHaveLength(6);
    expect(honeycomb.helices).toHaveLength(6);
  });
});
