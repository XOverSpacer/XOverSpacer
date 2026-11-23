import honeycomCsv from "/examples/Honeycomb-6helix-Simple.csv?raw";
import honeycombJson from "/examples/Honeycomb-6helix-Simple.json?raw";
import squareCsv from "/examples/Square-4helix-Simple.csv?raw";
import squareJson from "/examples/Square-4helix-Simple.json?raw";
import skipInsertCsv from "/examples/Square-4helix-Skips-Inserts.csv?raw";
import skipInsertJson from "/examples/Square-4helix-Skips-Inserts.json?raw";
import { expect, test } from "vitest";

import { createScaffoldSeq } from "../dna";
import type { Design } from "../dna/design";
import { PREDEFINED_SEQUENCE } from "../dna/sequence/predefined";
import { parseCadnano, convertCadnano, parseProject } from "../fileFormats";
import { buildCsv } from "./exportCsv";
import { backbonePosition, buildExportStrands, exportOxdna, toTop } from "./exportOxdna";
import { buildProjectFile } from "./exportProject";
import honeycombDat from "./testData/Honeycomb-6helix-Simple.dat?raw";
import honeycombTop from "./testData/Honeycomb-6helix-Simple.top?raw";
import squareDat from "./testData/Square-4helix-Simple.dat?raw";
import squareTop from "./testData/Square-4helix-Simple.top?raw";
import skipInsertDat from "./testData/Square-4helix-Skips-Inserts.dat?raw";
import skipInsertTop from "./testData/Square-4helix-Skips-Inserts.top?raw";

//////////////////////////////////
//       buildCsv tests         //
//////////////////////////////////
test("throw error when scaffold sequence has not defined", () => {
  const design: Design = {
    lattice: "square",
    helices: [],
    strands: [],
    insertions: [],
    deletions: [],
  };

  expect(() => buildCsv(design)).toThrow("No scaffold sequence has been assigned");
});

const testCases = [
  {
    name: "Honeycomb-6helix-Simple",
    json: honeycombJson,
    csv: honeycomCsv,
    lattice: "honeycomb" as const,
  },
  {
    name: "Square-4helix-Simple",
    json: squareJson,
    csv: squareCsv,
    lattice: "square" as const,
  },
  {
    name: "Square-4helix-Skips-Inserts",
    json: skipInsertJson,
    csv: skipInsertCsv,
    lattice: "square" as const,
  },
];

// helper function to check each row of the csv
interface CsvRow {
  Start: string;
  End: string;
  Sequence: string;
  Length: number;
  Color: string;
}

function parseCsv(csv: string): CsvRow[] {
  const lines = csv.trim().split(/\r?\n/);
  const rows: CsvRow[] = [];

  for (const line of lines.slice(1)) {
    const [Start, End, Sequence, Length, Color] = line.split(",");
    rows.push({
      Start,
      End,
      Sequence,
      Length: Number(Length),
      Color,
    });
  }

  return rows;
}

function sortRows(rows: CsvRow[]): CsvRow[] {
  return rows.toSorted((a, b) => {
    const aKey = `${a.Start}|${a.End}|${a.Sequence}|${a.Length}|${a.Color}`;
    const bKey = `${b.Start}|${b.End}|${b.Sequence}|${b.Length}|${b.Color}`;

    return aKey.localeCompare(bKey);
  });
}

test.each(testCases)("builds CSV rows $name", ({ json, csv, lattice }) => {
  const cadnano = parseCadnano(json);
  const design = convertCadnano(cadnano, lattice);

  // assign same default sequence
  const scaffold = design.strands.find((s) => s.type === "scaffold")!;
  design.scaffoldSequences = {
    [scaffold.id]: createScaffoldSeq(PREDEFINED_SEQUENCE.m13mp18, 0, design, scaffold.id),
  };
  const actualCsv = buildCsv(design);
  const actualRows = parseCsv(actualCsv);
  const expectRows = parseCsv(csv);

  expect(sortRows(actualRows)).toEqual(sortRows(expectRows));
});

test("buildCsv include crossover spacer om staple sequence", () => {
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
            end: 3,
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
            start: 2,
            end: 3,
            forward: false,
          },
          {
            helixId: 0,
            start: 0,
            end: 1,
            forward: false,
          },
        ],
        crossovers: [
          {
            crossoverId: 0,
            afterDomainIndex: 0,
            spacer: ["T", "T"],
          },
        ],
        colour: 0xff0000,
      },
    ],
    insertions: [],
    deletions: [],
    scaffoldSequences: {
      0: {
        sequence: ["A", "C", "G", "T"],
        startingPoint: 0,
      },
    },
  };

  const csv = buildCsv(design);

  expect(csv).toContain("0[3],0[0],ACTTGT,6,#ff0000");
});

//////////////////////////////////
//       oxdna tests            //
//////////////////////////////////
const oxdnaCases = [
  {
    name: "Honeycomb-6helix-Simple",
    json: honeycombJson,
    top: honeycombTop,
    dat: honeycombDat,
    lattice: "honeycomb" as const,
  },
  {
    name: "Square-4helix-Simple",
    json: squareJson,
    top: squareTop,
    dat: squareDat,
    lattice: "square" as const,
  },
  {
    name: "Square-4helix-Skips-Inserts",
    json: skipInsertJson,
    top: skipInsertTop,
    dat: skipInsertDat,
    lattice: "square" as const,
  },
];

// imports a caDNAno example and assigns m13mp18
function loadDesign(json: string, lattice: "square" | "honeycomb"): Design {
  const design = convertCadnano(parseCadnano(json), lattice);
  const scaffold = design.strands.find((s) => s.type === "scaffold")!;
  design.scaffoldSequences = {
    [scaffold.id]: createScaffoldSeq(PREDEFINED_SEQUENCE.m13mp18, 0, design, scaffold.id),
  };
  return design;
}

// reads a .top file into one 5' to 3' sequence per strand (sorted, since strand order can differ)
function topSequences(top: string): string[] {
  const rows = top.trim().split(/\r?\n/).slice(1);
  const strands = new Map<string, string>();
  for (const row of rows) {
    const [strand, base] = row.split(" ");
    strands.set(strand, (strands.get(strand) ?? "") + base);
  }
  // .top lists 3' to 5', so reverse each strand
  return [...strands.values()].map((s) => s.split("").toReversed().join("")).toSorted();
}

test.each(oxdnaCases)(
  "oxDNA files match the $name reference files",
  ({ json, top, dat, lattice }) => {
    const result = exportOxdna(loadDesign(json, lattice));

    // same number of nucleotides and strands
    expect(result.top.split("\n")[0]).toBe(top.split(/\r?\n/)[0]);
    // same sequences (unpaired staple bases are T, inserts and skips handled)
    expect(topSequences(result.top)).toEqual(topSequences(top));

    // one line per nucleotide after the 3 header lines, each with 15 numbers
    const datLines = result.dat.trim().split("\n");
    expect(datLines.length).toBe(dat.trim().split(/\r?\n/).length);
    expect(datLines[3].split(" ")).toHaveLength(15);
  },
);

test("oxDNA linear strand ends have no neighbour", () => {
  const lines = toTop(buildExportStrands(loadDesign(squareJson, "square")))
    .trim()
    .split("\n");
  // first line of strand 1 is its 3' end, so no 3' neighbour
  expect(lines[1]).toMatch(/^1 [ACGT] -1 1$/);
});

test("oxDNA circular strand ends point at each other", () => {
  const design = loadDesign(squareJson, "square");
  design.strands.find((s) => s.type === "scaffold")!.circular = true; // pretend it's a loop

  const lines = toTop(buildExportStrands(design)).trim().split("\n");
  const scaffoldLines = lines.filter((line) => line.startsWith("1 "));
  const last = scaffoldLines.length - 1;

  expect(scaffoldLines[0].split(" ")[2]).toBe(String(last));
  expect(scaffoldLines[last].split(" ")[3]).toBe("0");
});

function distance(a: number[], b: number[]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

test("oxDNA spacer at the cut end of a circular scaffold is not pulled back to the start", () => {
  const design = loadDesign(squareJson, "square");
  const scaffold = design.strands.find((s) => s.type === "scaffold")!;
  const routed = buildExportStrands(design)[0].nucleotides.length;

  // close the loop with an N spacer, and give the sequence one base more than the route:
  // the scaffold runs out inside the spacer, so the loop never closes
  scaffold.circular = true;
  scaffold.crossovers.push({
    crossoverId: 9999,
    afterDomainIndex: scaffold.domains.length - 1,
    spacer: ["N", "N", "N"],
  });
  const { sequence } = design.scaffoldSequences![scaffold.id];
  design.scaffoldSequences![scaffold.id] = {
    sequence: sequence.slice(0, routed + 1),
    startingPoint: 0,
  };

  const exported = buildExportStrands(design)[0];
  expect(exported.circular).toBe(false);
  expect(exported.nucleotides).toHaveLength(routed + 1);

  const first = exported.nucleotides[0];
  const lastOnHelix = exported.nucleotides[routed - 1];
  const spacer = exported.nucleotides[routed];
  expect(spacer.pairKey).toBeUndefined();

  // an open strand's last spacer base stays by the end of the strand,
  // not half way back to the first nucleotide as it would to close a loop
  expect(distance(first.position, lastOnHelix.position)).toBeGreaterThan(1.2);
  expect(distance(spacer.position, lastOnHelix.position)).toBeLessThan(0.5);
});

test("oxDNA spacer bases left at the cut end of a scaffold each get their own position", () => {
  const design = loadDesign(squareJson, "square");
  const scaffold = design.strands.find((s) => s.type === "scaffold")!;
  const routed = buildExportStrands(design)[0].nucleotides.length;

  // a sequence with nothing to spare and a long N spacer on the last crossover:
  // the scaffold runs out inside the spacer, so the strand ends in spacer bases
  const lastDomain = scaffold.domains.at(-1)!;
  const tailLength = lastDomain.end - lastDomain.start + 1;
  scaffold.crossovers.at(-1)!.spacer = Array.from({ length: tailLength + 5 }, () => "N" as const);
  const { sequence } = design.scaffoldSequences![scaffold.id];
  design.scaffoldSequences![scaffold.id] = {
    sequence: sequence.slice(0, routed),
    startingPoint: 0,
  };

  const exported = buildExportStrands(design)[0];
  expect(exported.nucleotides).toHaveLength(routed);

  const tail = exported.nucleotides.slice(-tailLength);
  const lastOnHelix = exported.nucleotides.at(-tailLength - 1)!;
  expect(lastOnHelix.pairKey).toBeDefined();
  expect(tail.every((nt) => nt.pairKey === undefined)).toBe(true);

  // the tail carries on from the last helix base, one base rise at a time
  const chain = [lastOnHelix, ...tail];
  for (let i = 1; i < chain.length; i++) {
    expect(distance(chain[i].position, chain[i - 1].position)).toBeCloseTo(0.39, 2);
  }
  expect(distance(tail.at(-1)!.position, lastOnHelix.position)).toBeCloseTo(0.39 * tailLength, 1);
});

test("oxDNA spacer backbone sits midway between the backbones either side", () => {
  const design = loadDesign(squareJson, "square");
  design.strands.find((s) => s.type === "scaffold")!.crossovers[0].spacer = ["A"];
  const scaffold = buildExportStrands(design)[0];

  const i = scaffold.nucleotides.findIndex((nt) => nt.pairKey === undefined);
  const [before, spacer, after] = scaffold.nucleotides.slice(i - 1, i + 2).map(backbonePosition);

  for (let d = 0; d < 3; d++) {
    expect(spacer[d]).toBeCloseTo((before[d] + after[d]) / 2);
  }
});

test("oxDNA spacer backbones are evenly spaced on a straight line across a crossover", () => {
  const count = 4;
  const design = loadDesign(squareJson, "square");
  design.strands.find((s) => s.type === "scaffold")!.crossovers[0].spacer = Array.from(
    { length: count },
    () => "A" as const,
  );
  const scaffold = buildExportStrands(design)[0];

  const i = scaffold.nucleotides.findIndex((nt) => nt.pairKey === undefined);
  const run = scaffold.nucleotides.slice(i - 1, i + count + 1);
  expect(run.slice(1, -1).every((nt) => nt.pairKey === undefined)).toBe(true);
  expect(run[0].pairKey).toBeDefined();
  expect(run.at(-1)!.pairKey).toBeDefined();

  const backbones = run.map(backbonePosition);
  const first = backbones[0];
  const last = backbones.at(-1)!;

  // each backbone is the same fraction of the way along the line, so no zig-zag and no bunching
  backbones.forEach((backbone, k) => {
    const t = k / (count + 1);
    for (let d = 0; d < 3; d++) {
      expect(backbone[d]).toBeCloseTo(first[d] + (last[d] - first[d]) * t);
    }
  });

  // oxDNA needs unit direction vectors, at right angles to each other
  for (const nt of run) {
    expect(Math.hypot(...nt.a1)).toBeCloseTo(1);
    expect(Math.hypot(...nt.a3)).toBeCloseTo(1);
    expect(nt.a1[0] * nt.a3[0] + nt.a1[1] * nt.a3[1] + nt.a1[2] * nt.a3[2]).toBeCloseTo(0);
  }
});

interface OxviewMonomer {
  id: number;
  type: string;
  bp?: number;
}

interface OxviewFile {
  systems: { strands: { monomers: OxviewMonomer[] }[] }[];
}

test("oxView paired bases point at each other and are complementary", () => {
  const { oxview } = exportOxdna(loadDesign(skipInsertJson, "square"));
  const parsed: OxviewFile = JSON.parse(oxview);
  const monomers = parsed.systems[0].strands.flatMap((s) => s.monomers);
  const byId = new Map(monomers.map((m) => [m.id, m]));
  const pairs: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };

  for (const m of monomers) {
    if (m.bp !== undefined) {
      const partner = byId.get(m.bp);
      expect(partner).toBeDefined();
      expect(partner?.bp).toBe(m.id);
      expect(partner?.type).toBe(pairs[m.type]);
    }
  }
});

test("oxDNA export throws if no scaffold sequence has been assigned", () => {
  const design = convertCadnano(parseCadnano(squareJson), "square");
  expect(() => exportOxdna(design)).toThrow("has not been assigned");
});

//////////////////////////////////
//   buildProjectFile tests     //
//////////////////////////////////
test.each(testCases)(
  "project file round-trips through parseProject: $name",
  ({ json, lattice }) => {
    const design = convertCadnano(parseCadnano(json), lattice);
    const scaffold = design.strands.find((s) => s.type === "scaffold")!;
    design.scaffoldSequences = {
      [scaffold.id]: createScaffoldSeq(PREDEFINED_SEQUENCE.m13mp18, 5, design, scaffold.id),
    };

    // one spacer of each kind on the first scaffold crossover, if there is one
    if (scaffold.crossovers.length > 0) {
      scaffold.crossovers[0].spacer = ["N", "A", "T"];
    }

    const parsed = parseProject(buildProjectFile({ name: "my project", design }));

    expect(parsed.type).toBe("dna-origami-project");
    expect(parsed.name).toBe("my project");
    expect(parsed.design).toEqual(design);
  },
);
