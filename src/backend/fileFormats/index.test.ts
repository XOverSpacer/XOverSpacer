import fs from "node:fs";
import path from "node:path";

import squareSkipSample from "/examples//Square-4helix-Skips-Inserts.json?raw";
import honeycombSample from "/examples/Honeycomb-6helix-Simple.json?raw";
import squareSimpleSample from "/examples/Square-4helix-Simple.json?raw";
import { expect, test } from "vitest";

import { computeSlices } from "../dna";
import type { Lattice } from "../dna/design.ts";
import {
  LatticeImportError,
  pickLattice,
  buildHelices,
  getColour,
  getInsertionsAndDeletions,
  convertCadnano,
  traceStrands,
  toDomains,
  findCrossovers,
} from "./convertCadnano.ts";
import {
  ImportError,
  readJSON,
  validateShape,
  checkDesign,
  checkLinks,
  parseCadnano,
  parseProject,
} from "./index.ts";
import type { CadnanoVstrand, CadnanoLink, CadnanoFile } from "./types.ts";

//////////////////////////////////
//        readJSON tests        //
//////////////////////////////////

test("readJSON parse valid JSON", () => {
  const result = readJSON('{"name": "test"}');

  expect(result).toEqual({
    name: "test",
  });
});

test("readJSON parse valid JSON array", () => {
  const result = readJSON("[1, 2, 3]");

  expect(result).toEqual([1, 2, 3]);
});

test("readJSON throws error message", () => {
  expect(() => readJSON("{")).toThrow("Invalid JSON");
});

test("readJSON reject to parse invalid format JSON", () => {
  expect(() => readJSON('{"name":}')).toThrow(ImportError);
});

test("readJSON reject to parse non-JSON text", () => {
  expect(() => readJSON("hello world")).toThrow(ImportError);
});

//////////////////////////////////
//      validateShape tests     //
//////////////////////////////////

test("validateShape failed without vstrands", () => {
  expect(() =>
    validateShape({
      name: "test",
    }),
  ).toThrow(ImportError);
});

test("validateShape failed if vstrands is not an array", () => {
  expect(() =>
    validateShape({
      name: "test",
      vstrands: "this is not an array",
    }),
  ).toThrow(ImportError);
});

test("validateShape failed null input", () => {
  expect(() => validateShape(null)).toThrow(ImportError);
});

test("validateShape failed non-object input", () => {
  expect(() => validateShape("Hello world")).toThrow(ImportError);
  expect(() => validateShape(111)).toThrow(ImportError);
});

const validCadnanoShape = {
  name: "Square-4helix-Simple.json",
  vstrands: [
    {
      row: 0,
      col: 0,
      num: 0,
      scaf: [
        [-1, -1, -1, -1],
        [0, 0, 0, 1],
      ],
      stap: [
        [-1, -1, -1, -1],
        [0, 0, 0, 1],
      ],
      loop: [0, 0],
      skip: [0, 0],
      scafLoop: [],
      stapLoop: [],
      stap_colors: [[0, 13369344]],
      scaf_colors: [],
    },
  ],
};

test("validateShape success with valid caDNAno structure", () => {
  expect(() => validateShape(validCadnanoShape)).not.toThrow();
});

test("failed validateShape becasue of empty vstrand", () => {
  expect(() =>
    validateShape({
      name: "test.json",
      vstrands: [],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to missing required vstrand fields", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          row: 0,
          num: 0,
          scaf: [],
          stap: [],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to incorrect fields types", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          row: "0",
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to invalid link shape", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          scaf: [
            [1, 0, 1],
            [0, 0, 0, 1],
          ],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to invalid non-integer link shape values", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          scaf: [
            [1, 0, 1, 1.4],
            [0, 0, 0, 1],
          ],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to different stap and scaf length", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          stap: [[0, 0, 0, 1]],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to incorrect loop length", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          loop: [0],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("failed validateShape due to incorrect skip length", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          skip: [0, 0, 0],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("validateShape rejects skip with invalid values", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          skip: [0, 1],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("validateShape rejects to parse negative loop value", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          loop: [0, -1],
        },
      ],
    }),
  ).toThrow(ImportError);
});

test("validateShape successfully fills missing loops with zeros", () => {
  const { loop: _loop, ...withoutLoop } = validCadnanoShape.vstrands[0];
  const result = validateShape({
    ...validCadnanoShape,
    vstrands: [withoutLoop],
  });

  expect(result.vstrands[0].loop).toEqual([0, 0]);
});

test("validateShape successfully fills missing skip with zeros", () => {
  const { skip: _skip, ...withoutSkip } = validCadnanoShape.vstrands[0];
  const result = validateShape({
    ...validCadnanoShape,
    vstrands: [withoutSkip],
  });

  expect(result.vstrands[0].skip).toEqual([0, 0]);
});

test("validateShape successfully missing optional name", () => {
  const { name: _name, ...withoutName } = validCadnanoShape;
  expect(() => validateShape(withoutName)).not.toThrow();
});

test("validateShape failed due to location of invalid field", () => {
  expect(() =>
    validateShape({
      ...validCadnanoShape,
      vstrands: [
        {
          ...validCadnanoShape.vstrands[0],
          row: "invalid",
        },
      ],
    }),
  ).toThrow("Invalid caDNAno file at vstrands[0].row");
});

test("validateShape failed non-exist file", () => {
  expect(() => validateShape(null)).toThrow(/^Invalid caDNAno file:/);
});

//////////////////////////////////
//      checkDesign tests       //
//////////////////////////////////

/**
 * creates a simple valid helix for checkDesign
 */
function makeVstrand(num: number, numBases = 32): CadnanoVstrand {
  const emptyLink: CadnanoLink = [-1, -1, -1, -1];

  return {
    num,
    row: 0,
    col: num,
    scaf: Array.from({ length: numBases }, () => [...emptyLink] as CadnanoLink),
    stap: Array.from({ length: numBases }, () => [...emptyLink] as CadnanoLink),
    loop: Array.from({ length: numBases }, () => 0),
    skip: Array.from({ length: numBases }, () => 0),
    scafLoop: [],
    stapLoop: [],
    scaf_colors: [],
    stap_colors: [],
  };
}

test("checkDesign accepts helices with same number of bases", () => {
  const vstrands = [makeVstrand(0), makeVstrand(1)];

  expect(() => checkDesign(vstrands)).not.toThrow();
});

test("checkDesign rejects helices with different number of bases", () => {
  const vstrands = [makeVstrand(0, 32), makeVstrand(1, 64)];

  expect(() => checkDesign(vstrands)).toThrow("Helix 1 has 64 bases, should have 32");
});

test("checkDesign accepts skip values of 0 and -1", () => {
  const helix = makeVstrand(0);

  helix.skip[0] = -1;
  helix.skip[1] = 0;
  expect(() => checkDesign([helix])).not.toThrow();
});

test("checkDesign accepts loop with valid values", () => {
  const helix = makeVstrand(0);

  helix.loop[0] = 5;
  helix.loop[1] = 0;
  expect(() => checkDesign([helix])).not.toThrow();
});

test("checkDesign accepts colour indices within helix range", () => {
  const helix = makeVstrand(0);

  helix.scaf_colors = [[0, 255]];
  expect(() => checkDesign([helix])).not.toThrow();

  helix.scaf_colors = [[31, 255]];
  expect(() => checkDesign([helix])).not.toThrow();
});

test("checkDesign rejects colour indices outside of helix range", () => {
  const helix = makeVstrand(0);

  helix.scaf_colors = [[-1, 255]];
  expect(() => checkDesign([helix])).toThrow(ImportError);

  helix.scaf_colors = [[32, 255]];
  expect(() => checkDesign([helix])).toThrow(ImportError);
});

test("checkDesign accepts lattice with valid helix length", () => {
  const helix = makeVstrand(0, 21);
  expect(() => checkDesign([helix])).not.toThrow();

  const helix1 = makeVstrand(0, 63);
  expect(() => checkDesign([helix1])).not.toThrow();

  const helix2 = makeVstrand(0, 64);
  expect(() => checkDesign([helix2])).not.toThrow();
});

test("checkDesign rejects lattice with invalid helix length", () => {
  const helix = makeVstrand(0, 20);
  expect(() => checkDesign([helix])).toThrow(
    "Invalid helix length 20 - cannot determine lattice shape",
  );

  const helix1 = makeVstrand(0, 100);
  expect(() => checkDesign([helix1])).toThrow(
    "Invalid helix length 100 - cannot determine lattice shape",
  );
});

//////////////////////////////////
//      checkLinks tests        //
//////////////////////////////////
test("checkLinks accepts positions with no stand", () => {
  const helix = makeVstrand(0);
  expect(() => checkLinks([helix])).not.toThrow();
});

test("checkLinks rejects imcomplete -1 links", () => {
  const helix = makeVstrand(0);
  helix.scaf[0] = [-1, 0, -1, -1];
  expect(() => checkLinks([helix])).toThrow(
    "scaf at helix 0, base 0: helix and base must both be -1 or both be set",
  );

  helix.scaf[0] = [0, -1, -1, -1];
  expect(() => checkLinks([helix])).toThrow(ImportError);

  helix.scaf[0] = [-1, -1, 0, -1];
  expect(() => checkLinks([helix])).toThrow(ImportError);

  helix.scaf[0] = [-1, -1, -1, 0];
  expect(() => checkLinks([helix])).toThrow(ImportError);
});

test("checkLinks accepts base that point back to each other", () => {
  const helix0 = makeVstrand(0);
  const helix1 = makeVstrand(1);

  // 3' -> helix 1, base 0
  helix0.scaf[0] = [-1, -1, 1, 0];
  // 5' -> helix 0, base 0
  helix1.scaf[0] = [0, 0, -1, -1];

  expect(() => checkLinks([helix0, helix1])).not.toThrow();
});

test("checkLinks rejects link to a missing helix", () => {
  const helix = makeVstrand(0);
  helix.scaf[0] = [-1, -1, 3, 0];

  expect(() => checkLinks([helix])).toThrow(
    "scaf at helix 0, base 0 links to helix 3, base 0, which does not link back",
  );
});

test("checkLinks rejects link to a missing base", () => {
  const helix0 = makeVstrand(0);
  const helix1 = makeVstrand(1);
  helix0.scaf[0] = [-1, -1, 1, 50];

  expect(() => checkLinks([helix0, helix1])).toThrow(
    "scaf at helix 0, base 0 links to helix 1, base 50, which does not link back",
  );
});

test("checkLinks rejects non-valid 5' link", () => {
  const helix0 = makeVstrand(0);
  const helix1 = makeVstrand(1);
  helix1.scaf[0] = [0, 0, -1, -1];

  expect(() => checkLinks([helix0, helix1])).toThrow(
    "scaf at helix 1, base 0 links from helix 0, base 0, which does not link forward",
  );
});

//////////////////////////////////
//      parseCadnano tests      //
//////////////////////////////////
function makeEmptyLinks(numBases = 32): CadnanoLink[] {
  return Array.from({ length: numBases }, () => [-1, -1, -1, -1] as CadnanoLink);
}

function makeRawCadnano(name?: string) {
  return {
    ...(name ? { name } : {}),
    vstrands: [
      {
        row: 0,
        col: 0,
        num: 0,
        scaf: makeEmptyLinks(),
        stap: makeEmptyLinks(),
      },
    ],
  };
}

test("parseCadnano successfully parses a valid caDNAno file", () => {
  const text = JSON.stringify(makeRawCadnano("Square-4helix-Simple.json"));

  const result = parseCadnano(text);

  expect(result.name).toBe("Square-4helix-Simple");
  expect(result.vstrands).toHaveLength(1);
});

test("parseCadnano successfully parses a valid caDNAno file without naming", () => {
  const text = JSON.stringify(makeRawCadnano());
  const result0 = parseCadnano(text, "sample.json");

  expect(result0.name).toBe("sample");
  expect(result0.vstrands).toHaveLength(1);

  const result1 = parseCadnano(text, "sample.JSON");

  expect(result1.name).toBe("sample");
  expect(result1.vstrands).toHaveLength(1);
});

test("parseCadnano use design as default name", () => {
  const text = JSON.stringify(makeRawCadnano());
  const result = parseCadnano(text);

  expect(result.name).toBe("design");
  expect(result.vstrands).toHaveLength(1);
});

test("parseCadnano rejects invalid JSON", () => {
  const text = JSON.stringify({ name: "test" });
  expect(() => parseCadnano(text)).toThrow("Invalid caDNAno file at vstrands");

  expect(() => parseCadnano("{")).toThrow("Invalid JSON");
});

test("parseCadnano rejects duplicate helix IDs", () => {
  const file = makeRawCadnano();
  file.vstrands.push(
    { ...file.vstrands[0], num: 1, col: 1 },
    { ...file.vstrands[0], row: 20, col: 20 },
  );

  expect(() => parseCadnano(JSON.stringify(file))).toThrow(ImportError);
});

function makeComplicateRawCadnano() {
  const helix0Scaf = makeEmptyLinks();
  const helix1Scaf = makeEmptyLinks();

  helix0Scaf[0] = [-1, -1, 0, 1];
  helix0Scaf[1] = [0, 0, 1, 1];
  helix1Scaf[1] = [0, 1, 1, 2];
  helix1Scaf[2] = [1, 1, -1, -1];

  const helix0Stap = makeEmptyLinks();
  const helix1Stap = makeEmptyLinks();

  helix0Stap[10] = [-1, -1, 1, 10];
  helix1Stap[10] = [0, 10, -1, -1];

  return {
    name: "complicated-test.json",
    vstrands: [
      {
        row: 0,
        col: 0,
        num: 0,
        scaf: helix0Scaf,
        stap: helix0Stap,
      },
      {
        row: 0,
        col: 1,
        num: 1,
        scaf: helix1Scaf,
        stap: helix1Stap,
      },
    ],
  };
}

test("parseCadnano parses with multiple valid links", () => {
  const text = JSON.stringify(makeComplicateRawCadnano());
  const result = parseCadnano(text);
  expect(result.name).toBe("complicated-test");
  expect(result.vstrands).toHaveLength(2);
  expect(result.vstrands[0].scaf[1]).toEqual([0, 0, 1, 1]);
  expect(result.vstrands[1].scaf[1]).toEqual([0, 1, 1, 2]);
});

///////////////////////////////////////
//        Example file tests         //
///////////////////////////////////////

test("parseCadnano parses the simple square example", () => {
  const result = parseCadnano(squareSimpleSample);

  expect(result.name).toBe("Square-4helix-Simple");
  expect(result.vstrands).toHaveLength(4);
});

test("parseCadnano parses the square example with skips and inserts", () => {
  const result = parseCadnano(squareSkipSample);

  expect(result.name).toBe("Square-4helix-Skips-Inserts");
  expect(result.vstrands).toHaveLength(4);
});

test("parseCadnano parses the honeycomb example", () => {
  const result = parseCadnano(honeycombSample);

  expect(result.name).toBe("Honeycomb-6helix-Simple");
  expect(result.vstrands).toHaveLength(6);
});

//////////////////////////////////
//      cadnano test files      //
//////////////////////////////////
const cadnanoTestFilesDir = path.resolve(__dirname, "./testData/cadnano/");
const cadnanoTestFiles = fs.readdirSync(cadnanoTestFilesDir);

//////////////////////////////////
//       pickLattice tests      //
//////////////////////////////////
test("pickLattice detects square lattice", () => {
  expect(pickLattice(32)).toBe("square");
  expect(pickLattice(1600)).toBe("square");
});

test("pickLattice detects honeycomb lattice", () => {
  expect(pickLattice(21)).toBe("honeycomb");
  expect(pickLattice(840)).toBe("honeycomb");
});

test("pickLattice uses selected lattice with length matches both", () => {
  expect(pickLattice(672, "square")).toBe("square");
  expect(pickLattice(672, "honeycomb")).toBe("honeycomb");
  expect(pickLattice(3360, "square")).toBe("square");
  expect(pickLattice(3360, "honeycomb")).toBe("honeycomb");
});

test("pickLattice rejects ambiguous lattice without a choice", () => {
  expect(() => pickLattice(672)).toThrow(LatticeImportError);
  expect(() => pickLattice(3360)).toThrow(LatticeImportError);
});

test("pickLattice rejects incompatible selected lattice", () => {
  expect(() => pickLattice(32, "honeycomb")).toThrow(ImportError);
  expect(() => pickLattice(21, "square")).toThrow(ImportError);
});

test("pickLattice rejects unsupported helix length", () => {
  expect(() => pickLattice(30)).toThrow(ImportError);
  expect(() => pickLattice(330)).toThrow(ImportError);
});

//////////////////////////////////
//      buildHelices tests      //
//////////////////////////////////
function makeVstrand2(num: number, row: number, col: number, numPositions: number): CadnanoVstrand {
  const links = Array.from({ length: numPositions }, () => [-1, -1, -1, -1] as CadnanoLink);

  return {
    num,
    row,
    col,
    scaf: links,
    stap: links,
    loop: Array.from({ length: numPositions }, () => 0),
    skip: Array.from({ length: numPositions }, () => 0),
    scafLoop: [],
    stapLoop: [],
    scaf_colors: [],
    stap_colors: [],
  };
}

test("buildHelices converts caDNAno vstrands to internal helices", () => {
  const vstrands = [makeVstrand2(4, 1, 2, 32)];

  expect(buildHelices(vstrands)).toEqual([
    {
      id: 4,
      row: 1,
      col: 2,
      numPositions: 32,
    },
  ]);
});

test("buildHelices preserves helix id, lattice positions and order", () => {
  const vstrands = [
    makeVstrand2(2, 0, 1, 32),
    makeVstrand2(7, 2, 3, 32),
    makeVstrand2(11, 4, 5, 32),
  ];

  expect(buildHelices(vstrands)).toEqual([
    {
      id: 2,
      row: 0,
      col: 1,
      numPositions: 32,
    },
    {
      id: 7,
      row: 2,
      col: 3,
      numPositions: 32,
    },
    {
      id: 11,
      row: 4,
      col: 5,
      numPositions: 32,
    },
  ]);
});

//////////////////////////////////
//        getColour tests       //
//////////////////////////////////
test("getColour gets staple colour from the pre base", () => {
  const v = makeVstrand(3);
  v.stap_colors = [
    [1, 12345],
    [2, 67890],
  ];

  expect(getColour([v], { helixId: 3, index: 1 }, "staple")).toBe(12345);
  expect(getColour([v], { helixId: 3, index: 2 }, "staple")).toBe(67890);
});

test("getColour gets scaffold colour from the pre base", () => {
  const v = makeVstrand(2);
  v.scaf_colors = [[3, 10000]];

  expect(getColour([v], { helixId: 2, index: 3 }, "scaffold")).toBe(10000);
});

test("getColour returns undefined when no colour matches", () => {
  const v = makeVstrand(2);
  v.scaf_colors = [[1, 10000]];

  expect(getColour([v], { helixId: 2, index: 2 }, "scaffold")).toBeUndefined();
  expect(getColour([v], { helixId: 5, index: 2 }, "scaffold")).toBeUndefined();
});

test("getColour gets staple colour for multiple helices", () => {
  const v1 = makeVstrand(2);
  const v2 = makeVstrand(3);

  v1.stap_colors = [[2, 10000]];
  v2.stap_colors = [[2, 20000]];

  expect(getColour([v1, v2], { helixId: 2, index: 2 }, "staple")).toBe(10000);
  expect(getColour([v1, v2], { helixId: 3, index: 2 }, "staple")).toBe(20000);
});

test("getColour gets staple and scaffold colour", () => {
  const v = makeVstrand(2);

  v.stap_colors = [[2, 10000]];
  v.scaf_colors = [[2, 20000]];

  expect(getColour([v], { helixId: 2, index: 2 }, "staple")).toBe(10000);
  expect(getColour([v], { helixId: 2, index: 2 }, "scaffold")).toBe(20000);
});

////////////////////////////////////////
//   getInsertionsAndDeletions tests  //
////////////////////////////////////////
test("getInsertionsAndDeletions returns insertions and deletions", () => {
  const v = makeVstrand(5, 5);
  v.loop = [0, 0, 2, 10];
  v.skip = [0, -1, 0, 0];

  expect(getInsertionsAndDeletions([v])).toEqual({
    insertions: [
      {
        helixId: 5,
        index: 2,
        count: 2,
      },
      {
        helixId: 5,
        index: 3,
        count: 10,
      },
    ],
    deletions: [
      {
        helixId: 5,
        index: 1,
      },
    ],
  });
});

test("getInsertionsAndDeletions returns insertions and deletions for multiple helices", () => {
  const v1 = makeVstrand(2, 5);
  const v2 = makeVstrand(4, 5);
  v1.loop = [0, 2, 0, 0];
  v1.skip = [-1, 0, 0, 0];

  v2.loop = [0, 0, 0, 10];
  v2.skip = [0, 0, 0, -1];

  expect(getInsertionsAndDeletions([v1, v2])).toEqual({
    insertions: [
      {
        helixId: 2,
        index: 1,
        count: 2,
      },
      {
        helixId: 4,
        index: 3,
        count: 10,
      },
    ],
    deletions: [
      {
        helixId: 2,
        index: 0,
      },
      {
        helixId: 4,
        index: 3,
      },
    ],
  });
});

//////////////////////////////////
//    convertCadnano tests      //
//////////////////////////////////
test("convertCadnano converts a caDNAno file into the internal design with circular staple", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  // h0,0 -> h0,1 -> h1,2 -> h1,1 -> h0,0
  v0.stap[0] = [1, 1, 0, 1];
  v0.stap[1] = [0, 0, 1, 2];
  v1.stap[1] = [1, 2, 1, 1];
  v1.stap[2] = [0, 1, 1, 1];

  const file: CadnanoFile = {
    name: "circular-design",
    vstrands: [v0, v1],
  };

  expect(convertCadnano(file, "square")).toEqual({
    lattice: "square",
    helices: [
      {
        id: 0,
        row: 0,
        col: 0,
        numPositions: 32,
      },
      {
        id: 1,
        row: 0,
        col: 1,
        numPositions: 32,
      },
    ],
    strands: [
      {
        id: 0,
        type: "staple",
        circular: true,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 1,
            forward: true,
          },
          {
            helixId: 1,
            start: 1,
            end: 2,
            forward: false,
          },
        ],
        crossovers: [
          {
            crossoverId: 0,
            afterDomainIndex: 0,
            spacer: [],
          },
          {
            crossoverId: 1,
            afterDomainIndex: 1,
            spacer: [],
          },
        ],
        colour: undefined,
      },
    ],

    insertions: [],
    deletions: [],
  });
});

test("convertCadnano converts a caDNAno file into the internal design", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  v0.stap[0] = [-1, -1, 0, 1];
  v0.stap[1] = [0, 0, 1, 2];
  v1.stap[1] = [1, 2, -1, -1];
  v1.stap[2] = [0, 1, 1, 1];

  v0.stap_colors = [[0, 12345]];
  v0.loop[3] = 2;
  v1.skip[3] = -1;

  const file: CadnanoFile = {
    name: "test-design",
    vstrands: [v0, v1],
  };

  expect(convertCadnano(file, "square")).toEqual({
    lattice: "square",
    helices: [
      {
        id: 0,
        row: 0,
        col: 0,
        numPositions: 32,
      },
      {
        id: 1,
        row: 0,
        col: 1,
        numPositions: 32,
      },
    ],
    strands: [
      {
        id: 0,
        type: "staple",
        circular: false,
        domains: [
          {
            helixId: 0,
            start: 0,
            end: 1,
            forward: true,
          },
          {
            helixId: 1,
            start: 1,
            end: 2,
            forward: false,
          },
        ],
        crossovers: [
          {
            crossoverId: 0,
            afterDomainIndex: 0,
            spacer: [],
          },
        ],
        colour: 12345,
      },
    ],

    insertions: [
      {
        helixId: 0,
        index: 3,
        count: 2,
      },
    ],

    deletions: [
      {
        helixId: 1,
        index: 3,
      },
    ],
  });
});

test("convertCadnano converts a caDNAno file into the internal design with single-base scaffold domain", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  v0.scaf[0] = [-1, -1, 1, 2];
  v1.scaf[1] = [1, 2, -1, -1];
  v1.scaf[2] = [0, 0, 1, 1];

  const file: CadnanoFile = {
    name: "single-base-design",
    vstrands: [v0, v1],
  };

  expect(convertCadnano(file, "square").strands).toEqual([
    {
      id: 0,
      type: "scaffold",
      circular: false,
      domains: [
        {
          helixId: 0,
          start: 0,
          end: 0,
          forward: true,
        },
        {
          helixId: 1,
          start: 1,
          end: 2,
          forward: false,
        },
      ],
      crossovers: [
        {
          crossoverId: 0,
          afterDomainIndex: 0,
          spacer: [],
        },
      ],
    },
  ]);
});

//////////////////////////////////
//       integrated tests       //
//////////////////////////////////
const exampleFilesDir = path.resolve(__dirname, "../../../examples/");
const exampleFiles = fs.readdirSync(exampleFilesDir).filter((f) => f.endsWith(".json"));
test.each(exampleFiles)(
  "parseCadnano and convertCadnano succeed on example file: %s",
  (fileName) => {
    const filePath = path.join(exampleFilesDir, fileName);
    const jsonText = fs.readFileSync(filePath, "utf-8");
    const cadnano = parseCadnano(jsonText);
    let lattice: Lattice;
    if (fileName.startsWith("Square")) {
      lattice = "square";
    } else {
      lattice = "honeycomb";
    }

    const design = convertCadnano(cadnano, lattice);
    expect(design.lattice).toBe(lattice);
    expect(design.helices.length).toBe(cadnano.vstrands.length);
    expect(design.strands.length).toBeGreaterThan(0);
  },
);

test.each(cadnanoTestFiles)(
  "parseCadnano and convertCadnano succeed on cadnano repo file: %s",
  (fileName) => {
    const filePath = path.join(cadnanoTestFilesDir, fileName);
    const jsonText = fs.readFileSync(filePath, "utf-8");
    const cadnano = parseCadnano(jsonText);
    const numBases = cadnano.vstrands[0].scaf.length;
    const lattice = pickLattice(numBases);
    const design = convertCadnano(cadnano, lattice);

    expect(design.lattice).toBe(lattice);
    expect(design.helices.length).toBe(cadnano.vstrands.length);
    expect(design.strands.length).toBeGreaterThan(0);
  },
);

test("convertCadnano gives the expected counts for the examples", () => {
  const samples = [
    {
      text: squareSimpleSample,
      lattice: "square",
      strands: 8,
      crossovers: 19,
      insertions: 0,
      deletions: 0,
    },
    {
      text: squareSkipSample,
      lattice: "square",
      strands: 8,
      crossovers: 19,
      insertions: 2,
      deletions: 8,
    },
    {
      text: honeycombSample,
      lattice: "honeycomb",
      strands: 10,
      crossovers: 27,
      insertions: 0,
      deletions: 0,
    },
  ] as const;

  for (const sample of samples) {
    const design = convertCadnano(parseCadnano(sample.text), sample.lattice);

    let crossovers = 0;
    for (const strand of design.strands) {
      crossovers += strand.crossovers.length;
    }

    expect(design.strands).toHaveLength(sample.strands);
    expect(crossovers).toBe(sample.crossovers);
    expect(design.insertions).toHaveLength(sample.insertions);
    expect(design.deletions).toHaveLength(sample.deletions);
  }
});

test("convertCadnano keeps the red staple colour from the simple square example", () => {
  const design = convertCadnano(parseCadnano(squareSimpleSample), "square");
  const red = design.strands.find((s) => s.colour === 13369344);

  expect(red).toBeDefined();
  expect(red!.domains).toHaveLength(3);
  expect(red!.crossovers).toHaveLength(2);
});

// traceStrands tests
test("traceStrands returns nothing when helices are empty", () => {
  const vstrands = [makeVstrand(0), makeVstrand(1)];

  expect(traceStrands(vstrands, "scaf")).toEqual([]);
  expect(traceStrands(vstrands, "stap")).toEqual([]);
});

test("traceStrands follows a linear strand from 5' to 3'", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  // h0,2 -> h0,1 -> h0,0 -> h1,0 -> h1,1
  v0.stap[2] = [-1, -1, 0, 1];
  v0.stap[1] = [0, 2, 0, 0];
  v0.stap[0] = [0, 1, 1, 0];
  v1.stap[0] = [0, 0, 1, 1];
  v1.stap[1] = [1, 0, -1, -1];

  const result = traceStrands([v0, v1], "stap");

  expect(result).toHaveLength(1);
  expect(result[0].type).toBe("staple");
  expect(result[0].circular).toBe(false);
  expect(result[0].bases).toEqual([
    { helixId: 0, index: 2 },
    { helixId: 0, index: 1 },
    { helixId: 0, index: 0 },
    { helixId: 1, index: 0 },
    { helixId: 1, index: 1 },
  ]);
});

test("traceStrands uses scaf for scaffold and stap for staple", () => {
  const v0 = makeVstrand(0);

  v0.scaf[0] = [-1, -1, 0, 1];
  v0.scaf[1] = [0, 0, -1, -1];

  v0.stap[5] = [-1, -1, 0, 4];
  v0.stap[4] = [0, 5, -1, -1];

  const scaf = traceStrands([v0], "scaf");
  expect(scaf).toHaveLength(1);
  expect(scaf[0].type).toBe("scaffold");
  expect(scaf[0].bases).toEqual([
    { helixId: 0, index: 0 },
    { helixId: 0, index: 1 },
  ]);

  const stap = traceStrands([v0], "stap");
  expect(stap).toHaveLength(1);
  expect(stap[0].type).toBe("staple");
  expect(stap[0].bases).toEqual([
    { helixId: 0, index: 5 },
    { helixId: 0, index: 4 },
  ]);
});

test("traceStrands finds more than one strand", () => {
  const v0 = makeVstrand(0);

  v0.stap[0] = [-1, -1, 0, 1];
  v0.stap[1] = [0, 0, -1, -1];

  v0.stap[10] = [-1, -1, 0, 11];
  v0.stap[11] = [0, 10, -1, -1];

  const result = traceStrands([v0], "stap");

  expect(result).toHaveLength(2);
  expect(result[0].bases[0]).toEqual({ helixId: 0, index: 0 });
  expect(result[1].bases[0]).toEqual({ helixId: 0, index: 10 });
});

test("traceStrands finds a circular strand and starts it at a new domain", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  // loop:h0,2 -> h0,1 -> h0,0 -> h1,0 -> h1,1 -> h1,2 -> h0,2
  // h0,0 is found first but it's the end of a domain so the list should get rotated to start at h1,0
  v0.stap[2] = [1, 2, 0, 1];
  v0.stap[1] = [0, 2, 0, 0];
  v0.stap[0] = [0, 1, 1, 0];
  v1.stap[0] = [0, 0, 1, 1];
  v1.stap[1] = [1, 0, 1, 2];
  v1.stap[2] = [1, 1, 0, 2];

  const result = traceStrands([v0, v1], "stap");

  expect(result).toHaveLength(1);
  expect(result[0].circular).toBe(true);
  expect(result[0].bases).toEqual([
    { helixId: 1, index: 0 },
    { helixId: 1, index: 1 },
    { helixId: 1, index: 2 },
    { helixId: 0, index: 2 },
    { helixId: 0, index: 1 },
    { helixId: 0, index: 0 },
  ]);
});

test("traceStrands circular strand with no domain change keeps its start", () => {
  const v0 = makeVstrand(0);

  // 2 base loop on the same helix: h0,0 -> h0,1 -> back to h0,0
  v0.stap[0] = [0, 1, 0, 1];
  v0.stap[1] = [0, 0, 0, 0];

  const result = traceStrands([v0], "stap");

  expect(result).toHaveLength(1);
  expect(result[0].circular).toBe(true);
  expect(result[0].bases).toEqual([
    { helixId: 0, index: 0 },
    { helixId: 0, index: 1 },
  ]);
});

test("traceStrands finds a linear and a circular strand in the same design", () => {
  const v0 = makeVstrand(0);
  const v1 = makeVstrand(1);

  // linear: h0,20 -> h0,21
  v0.stap[20] = [-1, -1, 0, 21];
  v0.stap[21] = [0, 20, -1, -1];

  // circular: h0,0 -> h1,0 -> h1,1 -> h0,1 -> h0,0
  v0.stap[0] = [0, 1, 1, 0];
  v1.stap[0] = [0, 0, 1, 1];
  v1.stap[1] = [1, 0, 0, 1];
  v0.stap[1] = [1, 1, 0, 0];

  const result = traceStrands([v0, v1], "stap");

  expect(result).toHaveLength(2);
  expect(result[0].circular).toBe(false);
  expect(result[1].circular).toBe(true);
  expect(result[1].bases).toHaveLength(4);
});

test("traceStrands finds 1 scaffold and 7 staples in the simple square example", () => {
  const cadnano = parseCadnano(squareSimpleSample);

  expect(traceStrands(cadnano.vstrands, "scaf")).toHaveLength(1);
  expect(traceStrands(cadnano.vstrands, "stap")).toHaveLength(7);
});

test("traceStrands visits every linked base once in the examples", () => {
  const samples = [squareSimpleSample, squareSkipSample, honeycombSample];

  for (const sample of samples) {
    const cadnano = parseCadnano(sample);

    for (const kind of ["scaf", "stap"] as const) {
      let count = 0;
      for (const v of cadnano.vstrands) {
        for (const link of v[kind]) {
          if (link[0] !== -1 || link[2] !== -1) {
            count++;
          }
        }
      }

      // every one of them should show up exactly once
      const seen = new Set<string>();
      for (const strand of traceStrands(cadnano.vstrands, kind)) {
        for (const base of strand.bases) {
          seen.add(`${base.helixId},${base.index}`);
        }
      }

      expect(seen.size).toBe(count);
    }
  }
});

// oDomains tests
test("toDomains returns nothing for no bases", () => {
  expect(toDomains([], "staple")).toEqual([]);
});

test("toDomains makes one forward domain when index goes up", () => {
  const bases = [
    { helixId: 0, index: 3 },
    { helixId: 0, index: 4 },
    { helixId: 0, index: 5 },
  ];

  expect(toDomains(bases, "scaffold")).toEqual([{ helixId: 0, start: 3, end: 5, forward: true }]);
});

test("toDomains makes one backward domain when index goes down (start still <= end)", () => {
  const bases = [
    { helixId: 1, index: 5 },
    { helixId: 1, index: 4 },
    { helixId: 1, index: 3 },
  ];

  expect(toDomains(bases, "staple")).toEqual([{ helixId: 1, start: 3, end: 5, forward: false }]);
});

test("toDomains starts a new domain when going to another helix", () => {
  const bases = [
    { helixId: 0, index: 0 },
    { helixId: 0, index: 1 },
    { helixId: 1, index: 1 },
    { helixId: 1, index: 0 },
  ];

  expect(toDomains(bases, "staple")).toEqual([
    { helixId: 0, start: 0, end: 1, forward: true },
    { helixId: 1, start: 0, end: 1, forward: false },
  ]);
});

test("toDomains starts a new domain when bases on the same helix aren't next to each other", () => {
  const bases = [
    { helixId: 0, index: 0 },
    { helixId: 0, index: 1 },
    { helixId: 0, index: 10 },
    { helixId: 0, index: 11 },
  ];

  expect(toDomains(bases, "staple")).toEqual([
    { helixId: 0, start: 0, end: 1, forward: true },
    { helixId: 0, start: 10, end: 11, forward: true },
  ]);
});

test("toDomains single base scaffold is forward on even helix, backward on odd", () => {
  expect(toDomains([{ helixId: 0, index: 5 }], "scaffold")).toEqual([
    { helixId: 0, start: 5, end: 5, forward: true },
  ]);

  expect(toDomains([{ helixId: 1, index: 5 }], "scaffold")).toEqual([
    { helixId: 1, start: 5, end: 5, forward: false },
  ]);
});

test("toDomains single base staple is forward on odd helix, backward on even", () => {
  expect(toDomains([{ helixId: 0, index: 5 }], "staple")).toEqual([
    { helixId: 0, start: 5, end: 5, forward: false },
  ]);

  expect(toDomains([{ helixId: 1, index: 5 }], "staple")).toEqual([
    { helixId: 1, start: 5, end: 5, forward: true },
  ]);
});

test("toDomains handles a single base domain in the middle of a strand", () => {
  const bases = [
    { helixId: 0, index: 0 },
    { helixId: 0, index: 1 },
    { helixId: 1, index: 1 },
    { helixId: 2, index: 1 },
    { helixId: 2, index: 0 },
  ];

  expect(toDomains(bases, "staple")).toEqual([
    { helixId: 0, start: 0, end: 1, forward: true },
    { helixId: 1, start: 1, end: 1, forward: true },
    { helixId: 2, start: 0, end: 1, forward: false },
  ]);
});

test("toDomains gives the red staple 3 domains in the simple square example", () => {
  const cadnano = parseCadnano(squareSimpleSample);

  // the red staple starts at helix 0, base 23
  const red = traceStrands(cadnano.vstrands, "stap").find(
    (s) => s.bases[0].helixId === 0 && s.bases[0].index === 23,
  );
  expect(red).toBeDefined();

  expect(toDomains(red!.bases, "staple")).toEqual([
    { helixId: 0, start: 0, end: 23, forward: false },
    { helixId: 1, start: 0, end: 7, forward: true },
    { helixId: 2, start: 0, end: 7, forward: false },
  ]);
});

test("toDomains start <= end for every domain in the examples", () => {
  const samples = [squareSimpleSample, squareSkipSample, honeycombSample];

  for (const sample of samples) {
    const cadnano = parseCadnano(sample);
    const strands = [
      ...traceStrands(cadnano.vstrands, "scaf"),
      ...traceStrands(cadnano.vstrands, "stap"),
    ];

    for (const strand of strands) {
      for (const domain of toDomains(strand.bases, strand.type)) {
        expect(domain.start).toBeLessThanOrEqual(domain.end);
      }
    }
  }
});

// findCrossovers tests
const domain0 = { helixId: 0, start: 0, end: 7, forward: true };
const domain1 = { helixId: 1, start: 0, end: 7, forward: false };
const domain2 = { helixId: 2, start: 0, end: 7, forward: true };

test("findCrossovers returns nothing for no domains", () => {
  expect(findCrossovers([], false)).toEqual([]);
  expect(findCrossovers([], true)).toEqual([]);
});

test("findCrossovers returns nothing for one domain (linear)", () => {
  expect(findCrossovers([domain0], false)).toEqual([]);
});

test("findCrossovers linear strand has n - 1 crossovers", () => {
  expect(findCrossovers([domain0, domain1, domain2], false)).toEqual([
    { crossoverId: 0, afterDomainIndex: 0, spacer: [] },
    { crossoverId: 1, afterDomainIndex: 1, spacer: [] },
  ]);
});

test("findCrossovers circular strand has n crossovers (last one goes back to the first)", () => {
  expect(findCrossovers([domain0, domain1, domain2], true)).toEqual([
    { crossoverId: 0, afterDomainIndex: 0, spacer: [] },
    { crossoverId: 1, afterDomainIndex: 1, spacer: [] },
    { crossoverId: 2, afterDomainIndex: 2, spacer: [] },
  ]);
});

test("findCrossovers total matches the examples", () => {
  // square simple should have 19, honeycomb simple should have 27
  const samples = [
    { text: squareSimpleSample, expected: 19 },
    { text: honeycombSample, expected: 27 },
  ];

  for (const sample of samples) {
    const cadnano = parseCadnano(sample.text);
    const strands = [
      ...traceStrands(cadnano.vstrands, "scaf"),
      ...traceStrands(cadnano.vstrands, "stap"),
    ];

    let total = 0;
    for (const strand of strands) {
      const domains = toDomains(strand.bases, strand.type);
      total += findCrossovers(domains, strand.circular).length;
    }

    expect(total).toBe(sample.expected);
  }
});

//////////////////////////////////
//      uniquei]Id fix tests    //
//////////////////////////////////
test("findCrossovers ids start at firstId", () => {
  expect(findCrossovers([domain0, domain1, domain2], false, 5)).toEqual([
    { crossoverId: 5, afterDomainIndex: 0, spacer: [] },
    { crossoverId: 6, afterDomainIndex: 1, spacer: [] },
  ]);

  expect(findCrossovers([domain0, domain1, domain2], true, 10)).toEqual([
    { crossoverId: 10, afterDomainIndex: 0, spacer: [] },
    { crossoverId: 11, afterDomainIndex: 1, spacer: [] },
    { crossoverId: 12, afterDomainIndex: 2, spacer: [] },
  ]);
});

test("convertCadnano gives every crossover a unique id across the design", () => {
  const samples = [
    { text: squareSimpleSample, lattice: "square" },
    { text: squareSkipSample, lattice: "square" },
    { text: honeycombSample, lattice: "honeycomb" },
  ] as const;

  for (const sample of samples) {
    const design = convertCadnano(parseCadnano(sample.text), sample.lattice);

    const ids: number[] = [];
    for (const strand of design.strands) {
      for (const crossover of strand.crossovers) {
        ids.push(crossover.crossoverId);
      }
    }

    //should be 0, 1, 2,... monotonically increasing
    expect(ids).toEqual(ids.map((_, i) => i));
  }
});

test("computeSlices refers to crossovers by their unique id", () => {
  const design = convertCadnano(parseCadnano(squareSimpleSample), "square");
  const slices = computeSlices(design);

  const refs = [...slices.slices.flatMap((s) => s.crossovers), ...slices.unsliced];

  // every crossover appears exactly once
  const ids = refs.map((r) => r.crossoverId);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(19);

  // each ref points at a crossover on the right strand
  for (const ref of refs) {
    const strand = design.strands.find((s) => s.id === ref.strandId);
    expect(strand?.crossovers.some((c) => c.crossoverId === ref.crossoverId)).toBe(true);
  }
});

//////////////////////////////////
//        reimport tests        //
//////////////////////////////////
function makeProjectFile() {
  return {
    type: "dna-origami-project" as const,
    name: "Test Project",
    design: convertCadnano(parseCadnano(squareSimpleSample), "square"),
  };
}

test("parseProject parses a valid project file", () => {
  const project = makeProjectFile();
  const result = parseProject(JSON.stringify(project));
  expect(result).toEqual(project);
});

test("parseProject rejects invalid JSON", () => {
  expect(() => parseProject("dfe")).toThrow("Invalid JSON");
});

test("parseProject rejects invalid project type", () => {
  const project = makeProjectFile();

  const invalidProject = {
    ...project,
    type: "not-a-project",
  };

  expect(() => parseProject(JSON.stringify(invalidProject))).toThrow("Invalid project file");
});

test("parseProject rejects duplicate helix IDs", () => {
  const project = structuredClone(makeProjectFile());
  project.design.helices[1].id = project.design.helices[0].id;
  expect(() => {
    parseProject(JSON.stringify(project));
  }).toThrow("Duplicate helix ID");
});

test("parseProject rejects duplicate strand IDs", () => {
  const project = structuredClone(makeProjectFile());
  project.design.strands[1].id = project.design.strands[0].id;
  expect(() => {
    parseProject(JSON.stringify(project));
  }).toThrow("Duplicate strand ID");
});

test("parseProject rejects duplicate crossover IDs", () => {
  const project = structuredClone(makeProjectFile());
  const crossovers = project.design.strands.flatMap((strand) => strand.crossovers);
  crossovers[1].crossoverId = crossovers[0].crossoverId;
  expect(() => {
    parseProject(JSON.stringify(project));
  }).toThrow("Duplicate crossover ID");
});

test("parseProject rejects domain referencing missing helix", () => {
  const project = structuredClone(makeProjectFile());
  project.design.strands[0].domains[0].helixId = 1000;
  expect(() => {
    parseProject(JSON.stringify(project));
  }).toThrow("references non-existent helix 1000");
});

test("parseProject rejects domain outside helix", () => {
  const project = structuredClone(makeProjectFile());
  project.design.strands[0].domains[0].end = 1000;
  expect(() => {
    parseProject(JSON.stringify(project));
  }).toThrow("is outside helix");
});

test("parseProject preserves scaffold sequences", () => {
  const project = structuredClone(makeProjectFile());
  const scaffold = project.design.strands.find((strand) => strand.type === "scaffold")!;
  project.design.scaffoldSequences = {
    [scaffold.id]: { sequence: ["A", "C", "G", "T"], startingPoint: 1 },
  };

  const result = parseProject(JSON.stringify(project));
  expect(result.design.scaffoldSequences?.[scaffold.id]).toEqual({
    sequence: ["A", "C", "G", "T"],
    startingPoint: 1,
  });
});

test("parseProject rejects sequence for missing scaffold", () => {
  const project = structuredClone(makeProjectFile());
  project.design.scaffoldSequences = {
    [999]: { sequence: ["A", "C", "G", "T"], startingPoint: 0 },
  };

  expect(() => parseProject(JSON.stringify(project))).toThrow(
    "Scaffold sequence references non-existent scaffold 999",
  );
});

test("parseProject preserves crossover spacers", () => {
  const project = structuredClone(makeProjectFile());
  const strands = project.design.strands.find((strand) => strand.crossovers.length > 0)!;
  strands.crossovers[0].spacer = ["A", "T", "G"];
  const result = parseProject(JSON.stringify(project));
  const restoredStrand = result.design.strands.find((item) => item.id === strands.id)!;
  expect(restoredStrand.crossovers[0].spacer).toEqual(["A", "T", "G"]);
});

//////////////////////////////////
//          edge cases          //
//////////////////////////////////
function expectRejected(
  change: (project: ReturnType<typeof makeProjectFile>) => void,
  message: string | RegExp,
) {
  const project = structuredClone(makeProjectFile());
  change(project);
  expect(() => parseProject(JSON.stringify(project))).toThrow(message);
}

function firstStrandWithCrossover(project: ReturnType<typeof makeProjectFile>, type: string) {
  return project.design.strands.find((s) => s.type === type && s.crossovers.length > 0)!;
}

test("parseProject rejects a domain whose start is after its end", () => {
  expectRejected((project) => {
    const domain = project.design.strands[0].domains[0];
    domain.start = domain.end + 1;
  }, "start is greater than end");
});

test("parseProject rejects a crossover after the last domain of a linear strand", () => {
  expectRejected((project) => {
    const strand = firstStrandWithCrossover(project, "staple");
    strand.circular = false;
    strand.crossovers[0].afterDomainIndex = strand.domains.length - 1;
  }, "has invalid domain index");
});

test("parseProject allows a crossover after the last domain of a circular strand", () => {
  const project = structuredClone(makeProjectFile());
  const strand = firstStrandWithCrossover(project, "staple");
  strand.circular = true;
  strand.crossovers.at(-1)!.afterDomainIndex = strand.domains.length - 1;
  expect(parseProject(JSON.stringify(project)).design).toEqual(project.design);
});

test("parseProject rejects an N spacer on a staple", () => {
  expectRejected((project) => {
    firstStrandWithCrossover(project, "staple").crossovers[0].spacer = ["T", "N"];
  }, "has an N spacer base");
});

test("parseProject accepts an N spacer on a scaffold", () => {
  const project = structuredClone(makeProjectFile());
  firstStrandWithCrossover(project, "scaffold").crossovers[0].spacer = ["N", "A"];
  expect(parseProject(JSON.stringify(project)).design).toEqual(project.design);
});

test("parseProject rejects an insertion past the end of its helix", () => {
  expectRejected((project) => {
    const helix = project.design.helices[0];
    project.design.insertions.push({ helixId: helix.id, index: helix.numPositions, count: 1 });
  }, "Invalid insertion");
});

test("parseProject rejects a deletion on a missing helix", () => {
  expectRejected((project) => {
    project.design.deletions.push({ helixId: 9999, index: 0 });
  }, "Invalid deletion");
});

test("parseProject rejects a starting point at the end of the sequence", () => {
  expectRejected((project) => {
    const scaffold = project.design.strands.find((s) => s.type === "scaffold")!;
    project.design.scaffoldSequences = {
      [scaffold.id]: { sequence: ["A", "C"], startingPoint: 2 },
    };
  }, "Invalid starting point");
});

test.each(["1.5", "", " ", "abc", "01", "1e0", "-0"])(
  "parseProject rejects scaffold sequence key %j",
  (key) => {
    expectRejected((project) => {
      project.design.scaffoldSequences = { [key]: { sequence: ["A"], startingPoint: 0 } };
    }, "Invalid scaffold Id");
  },
);

test("parseProject rejects a design with no helices", () => {
  expectRejected((project) => {
    project.design.helices = [];
  }, "Invalid project file");
});

test("parseProject ignores unknown extra fields", () => {
  const project = { ...makeProjectFile(), extra: true };
  expect(parseProject(JSON.stringify(project))).toEqual(makeProjectFile());
});

test("parseProject accepts a plain numeric scaffold sequence key", () => {
  const project = structuredClone(makeProjectFile());
  const scaffold = project.design.strands.find((s) => s.type === "scaffold")!;
  project.design.scaffoldSequences = {
    [String(scaffold.id)]: { sequence: ["A"], startingPoint: 0 },
  };
  expect(() => parseProject(JSON.stringify(project))).not.toThrow();
});

test("parseProject rejects an insertion and a deletion at the same base", () => {
  expectRejected((project) => {
    const helixId = project.design.helices[0].id;
    project.design.insertions.push({ helixId, index: 1, count: 2 });
    project.design.deletions.push({ helixId, index: 1 });
  }, "Insertion and deletion at the same base");
});

test("parseProject rejects the same deletion listed twice", () => {
  expectRejected((project) => {
    const helixId = project.design.helices[0].id;
    project.design.deletions.push({ helixId, index: 1 }, { helixId, index: 1 });
  }, "Duplicate deletion");
});

test("parseProject rejects the same insertion listed twice", () => {
  expectRejected((project) => {
    const helixId = project.design.helices[0].id;
    project.design.insertions.push(
      { helixId, index: 1, count: 1 },
      { helixId, index: 1, count: 3 },
    );
  }, "Duplicate insertion");
});

test("parseProject accepts an insertion and a deletion on different bases", () => {
  const project = structuredClone(makeProjectFile());
  const helixId = project.design.helices[0].id;
  project.design.insertions.push({ helixId, index: 1, count: 2 });
  project.design.deletions.push({ helixId, index: 2 });
  expect(() => parseProject(JSON.stringify(project))).not.toThrow();
});

test("parseCadnano rejects a base with both a loop and a skip", () => {
  const file = JSON.parse(squareSimpleSample);
  file.vstrands[1].loop[5] = 2;
  file.vstrands[1].skip[5] = -1;
  expect(() => parseCadnano(JSON.stringify(file))).toThrow(
    "Invalid file at vstrands[1]: base 5 has both a loop and a skip",
  );
});

test("parseCadnano accepts a loop and a skip on different bases", () => {
  const file = JSON.parse(squareSimpleSample);
  file.vstrands[1].loop[5] = 2;
  file.vstrands[1].skip[6] = -1;
  expect(() => parseCadnano(JSON.stringify(file))).not.toThrow();
});
