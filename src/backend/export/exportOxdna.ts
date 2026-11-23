import { assignSeq, findHelix } from "../dna";
import type { Base, Design, Helix, Lattice, Strand, StrandType } from "../dna";
import type {
  AssignedScaffoldStrand,
  AssignedStapleStrand,
  StrandRoutePosition,
} from "../dna/sequence/types";

// oxDNA length units (1 unit = 0.8518 nm)
// RISE and TWIST follow the usual oxDNA conventions
// other constants match the reference files we looked at

const RISE = 0.3897628551303122; // distance along the helix between bases
const AXIS_OFFSET = 0.6; // distance from a nucleotide to its helix axis
const HELIX_SPACING = { square: 2.6, honeycomb: 2.55 };
const TWIST = { square: 360 / (32 / 3), honeycomb: 360 / (21 / 2) }; // degrees per base
const START_ANGLE = { square: -18, honeycomb: -164 }; // angle of the forward strand at index 0
const BACKBONE_A1 = -0.34; // backbone site relative to the nucleotide centre, along a1
const BACKBONE_A2 = 0.3408; // and along a2
const SCAFFOLD_COLOUR = 3633362;
const DEFAULT_STAPLE_COLOUR = 8947848;

//angle = START_ANGLE - TWIST * index
//position = helix centre - AXIS_OFFSET * direction(angle), z = -RISE * index

type Vec3 = [number, number, number];

// one nucleotide with its base and 3D position
export interface ExportNucleotide {
  base: Base;
  position: Vec3;
  a1: Vec3; // points from the nucleotide towards its partner
  a3: Vec3; // points along the helix
  pairKey?: string; // "helixId,index,insertionOffset", undefined for spacer bases
}

export interface ExportStrand {
  type: StrandType;
  circular: boolean;
  colour: number;
  nucleotides: ExportNucleotide[]; // 5' to 3'
}

///////////////////////////////// building strands ////////////////////////////////

// Helper
function makeStrand(
  design: Design,
  strand: Strand,
  assigned: AssignedScaffoldStrand | AssignedStapleStrand,
): ExportStrand {
  // oxDNA needs a real base everywhere, so unpaired staple bases become T
  const seq = assigned.bases.map((b) => b.base ?? "T");

  const nucleotides: (ExportNucleotide | null)[] = assigned.bases.map((b, i) => {
    if (b.type === "spacer") {
      return null; // no helix position, filled in below
    }
    return {
      base: seq[i],
      ...helixGeometry(design, b, isForward(strand, b)),
      pairKey: `${b.helixId},${b.index},${b.insertionOffset}`,
    };
  });

  // a circular scaffold that ran out of sequence stops short of its route, so the loop is open
  const truncated = "truncated" in assigned && assigned.truncated;
  const circular = strand.circular && !truncated;

  const filled = fillSpacers(nucleotides, seq, circular);

  let colour = strand.colour ?? DEFAULT_STAPLE_COLOUR;
  if (strand.type === "scaffold") {
    colour = SCAFFOLD_COLOUR;
  }

  return {
    type: strand.type,
    circular,
    colour,
    nucleotides: filled,
  };
}

export function buildExportStrands(design: Design): ExportStrand[] {
  const assigned = assignSeq(design);
  const strandsById = new Map(design.strands.map((strand) => [strand.id, strand]));
  const strands: ExportStrand[] = [];

  for (const assignedStrand of [...assigned.scaffoldStrands, ...assigned.stapleStrands]) {
    const strand = strandsById.get(assignedStrand.strandId);
    if (strand === undefined) {
      throw new Error(`Cannot find strand ${assignedStrand.strandId}`);
    }
    strands.push(makeStrand(design, strand, assignedStrand));
  }

  centre(strands);
  return strands;
}

// direction of the domain a base sits in
function isForward(strand: Strand, place: StrandRoutePosition): boolean {
  const domain = strand.domains.find(
    (d) => d.helixId === place.helixId && d.start <= place.index && place.index <= d.end,
  );
  if (domain === undefined) {
    throw new Error(`Strand ${strand.id} has no domain at ${place.helixId}[${place.index}]`);
  }
  return domain.forward;
}
///////////////////////////////// geometry ////////////////////////////////
// centre of a helix , laid out like the caDNAno grid
function helixCentre(lattice: Lattice, helix: Helix): [number, number] {
  const s = HELIX_SPACING[lattice];

  if (lattice === "square") {
    return [helix.col * s, -helix.row * s];
  }

  // honeycomb: neighbouring columns are offset up and down by half a spacing
  const x = (helix.col * s * Math.sqrt(3)) / 2;
  let y = -helix.row * 1.5 * s;
  if ((helix.row + helix.col) % 2 === 0) {
    y += s / 2;
  }
  return [x, y];
}

function helixGeometry(design: Design, place: StrandRoutePosition, forward: boolean) {
  const helix = findHelix(design, place.helixId);

  // inserted bases sit between this index and the next one up, on both strands,
  // so a scaffold insert and its staple partner end up in the same place
  let index = place.index;
  if (place.insertionOffset > 0) {
    const insertion = design.insertions.find(
      (ins) => ins.helixId === place.helixId && ins.index === place.index,
    );
    const count = insertion?.count ?? place.insertionOffset;
    index += place.insertionOffset / (count + 1);
  }

  const lattice = design.lattice;
  let angle = START_ANGLE[lattice] - TWIST[lattice] * index;

  // the reverse strand sits on the opposite side of the helix, facing the forward strand
  if (!forward) {
    angle += 180;
  }

  const rad = (angle * Math.PI) / 180;
  const a1: Vec3 = [Math.cos(rad), Math.sin(rad), 0];

  const [cx, cy] = helixCentre(lattice, helix);
  const position: Vec3 = [cx - AXIS_OFFSET * a1[0], cy - AXIS_OFFSET * a1[1], -RISE * index];

  // a3 points opposite to the way the strand travels (higher index = lower z)
  const a3: Vec3 = [0, 0, forward ? 1 : -1];

  return { position, a1, a3 };
}

// offset vector from a nucleotide's centre to its backbone
function backboneOffset(a1: Vec3, a3: Vec3): Vec3 {
  // a2 = a3 X a1
  const a2: Vec3 = [
    a3[1] * a1[2] - a3[2] * a1[1],
    a3[2] * a1[0] - a3[0] * a1[2],
    a3[0] * a1[1] - a3[1] * a1[0],
  ];

  // offset = -0.34 * a1 + 0.3408 * a2
  return [
    BACKBONE_A1 * a1[0] + BACKBONE_A2 * a2[0],
    BACKBONE_A1 * a1[1] + BACKBONE_A2 * a2[1],
    BACKBONE_A1 * a1[2] + BACKBONE_A2 * a2[2],
  ];
}

// where the backbone of a nucleotide sits
export function backbonePosition(nt: ExportNucleotide): Vec3 {
  const offset = backboneOffset(nt.a1, nt.a3);
  return [nt.position[0] + offset[0], nt.position[1] + offset[1], nt.position[2] + offset[2]];
}

// places spacer bases evenly on a straight line between the bases
function fillSpacers(
  nucleotides: (ExportNucleotide | null)[],
  seq: Base[],
  circular: boolean,
): ExportNucleotide[] {
  const n = nucleotides.length;
  let i = 0;

  while (i < n) {
    if (nucleotides[i] !== null) {
      i++;
      continue;
    }

    // find the run of spacer bases from i to end - 1
    let end = i;
    while (end < n && nucleotides[end] === null) {
      end++;
    }

    let before = nucleotides[i - 1] ?? null;
    let after = nucleotides[end] ?? null;
    if (circular && after === null) {
      after = nucleotides[0];
    }

    const count = end - i;

    // a scaffold that ran out of sequence inside a spacer ends in spacer bases, with nothing after
    // to aim for
    // carry on from the last base along its helix, one base rise at a time,
    // so every base gets its own position
    if (before !== null && after === null) {
      for (let k = 0; k < count; k++) {
        const step = -RISE * (k + 1);
        nucleotides[i + k] = {
          base: seq[i + k],
          position: [
            before.position[0] + before.a3[0] * step,
            before.position[1] + before.a3[1] * step,
            before.position[2] + before.a3[2] * step,
          ],
          a1: before.a1,
          a3: before.a3,
        };
      }

      i = end;
      continue;
    }

    // just fallback: a spacer at the very start of a linear strand just sits next to the first base
    before = before ?? after;
    if (before === null || after === null) {
      throw new Error("Strand has no bases on a helix");
    }

    // backbones placed in even line
    const backboneBefore = backbonePosition(before);
    const backboneAfter = backbonePosition(after);

    for (let k = 0; k < count; k++) {
      const t = (k + 1) / (count + 1);
      const a1 =
        normalise([
          before.a1[0] + (after.a1[0] - before.a1[0]) * t,
          before.a1[1] + (after.a1[1] - before.a1[1]) * t,
          0,
        ]) ?? before.a1;
      const a3 = before.a3;
      const offset = backboneOffset(a1, a3);

      nucleotides[i + k] = {
        base: seq[i + k],
        position: [
          backboneBefore[0] + (backboneAfter[0] - backboneBefore[0]) * t - offset[0],
          backboneBefore[1] + (backboneAfter[1] - backboneBefore[1]) * t - offset[1],
          backboneBefore[2] + (backboneAfter[2] - backboneBefore[2]) * t - offset[2],
        ],
        a1,
        a3,
      };
    }

    i = end;
  }

  return nucleotides.map((nt) => {
    if (nt === null) {
      throw new Error("Spacer base was never given a position");
    }
    return nt;
  });
}

// normalise makes a direction arrow exactly 1 long.
//  oxDNA expects a1 and a3 to be unit vectors (length 1)
//  When fillSpacers blends two directions, the result is usually shorter than 1.
function normalise(v: Vec3): Vec3 | undefined {
  const length = Math.hypot(v[0], v[1], v[2]);
  if (length < 1e-6) {
    return undefined;
  }
  return [v[0] / length, v[1] / length, v[2] / length];
}

// positions are built from the caDNAno grid, so the structure starts near the
// corner of the grid and stretches off in one direction.
// oxDNA and oxView work best when the structure is centred in its simulation box.
function centre(strands: ExportStrand[]) {
  const all = strands.flatMap((s) => s.nucleotides);

  // average position of every nucleotide
  let x = 0;
  let y = 0;
  let z = 0;
  for (const nt of all) {
    x += nt.position[0];
    y += nt.position[1];
    z += nt.position[2];
  }
  x /= all.length;
  y /= all.length;
  z /= all.length;

  // subtracts the mean from every nucleotide's position, which slides the whole
  // structure so the average is now (0, 0, 0)
  for (const nt of all) {
    nt.position = [nt.position[0] - x, nt.position[1] - y, nt.position[2] - z];
  }
}

// box size: 1.5x the largest extent of the structure
// adds 50% extra space so the structure has room to move as it relaxes in the
// simulation (standard practise).
function boxSize(strands: ExportStrand[]): number {
  const all = strands.flatMap((s) => s.nucleotides);
  let biggest = 0;
  for (let d = 0; d < 3; d++) {
    // loop rather than Math.max(...values): spreading every nucleotide into
    // one call exceeds the engine's argument limit on large designs
    let lo = Infinity;
    let hi = -Infinity;
    for (const nt of all) {
      const v = nt.position[d];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    biggest = Math.max(biggest, hi - lo);
  }
  return Math.ceil(biggest * 1.5);
}

///////////////////////////////// file writers ////////////////////////////////

// oxDNA topology: each strand listed 3' to 5', with the index of its 3' and 5' neighbours.
// First line: total strands, e.g. 256 9 (256 nucleotides, 9 strands).
// first: the id where this strand starts.
// threeToFive: a reversed copy of the strand
// One line per nucleotide: strand base n3 n5.
// strand: the strand number, starting at 1 (strandIndex + 1).
// n3: the id of the neighbour on the 3' side, or -1 if this is the 3' end.
// n5: the id of the neighbour on the 5' side, or -1 if this is 5' end.

export function toTop(strands: ExportStrand[]): string {
  const total = strands.reduce((sum, s) => sum + s.nucleotides.length, 0);
  const lines = [`${total} ${strands.length}`];
  let first = 0;

  strands.forEach((strand, strandIndex) => {
    const n = strand.nucleotides.length;
    const last = first + n - 1;
    const threeToFive = [...strand.nucleotides].toReversed();

    threeToFive.forEach((nt, k) => {
      const id = first + k;
      let n3 = k === 0 ? -1 : id - 1;
      let n5 = k === n - 1 ? -1 : id + 1;
      if (strand.circular) {
        if (k === 0) n3 = last;
        if (k === n - 1) n5 = first;
      }
      lines.push(`${strandIndex + 1} ${nt.base} ${n3} ${n5}`);
    });

    first += n;
  });

  return lines.join("\n") + "\n";
}

// where each nucleotide is
// 3 header lines:
// t = 0: time zero, nothing has been simulated yet.
// b = 40 40 40: the box size.
// E = 0 0 0: energies, none yet.
// Then one line per nucleotide, in the same order as .top
//  position (3)  a1 (3)  a3 (3)  velocity (3)  angular velocity (3)

export function toDat(strands: ExportStrand[]): string {
  const box = boxSize(strands);
  const lines = ["t = 0", `b = ${box} ${box} ${box}`, "E = 0 0 0"];

  for (const strand of strands) {
    for (const nt of [...strand.nucleotides].toReversed()) {
      lines.push([...nt.position, ...nt.a1, ...nt.a3, 0, 0, 0, 0, 0, 0].join(" "));
    }
  }

  return lines.join("\n") + "\n";
}

// oxView file: JSON with each strand listed 5' to 3', ids match the .top
export function toOxview(strands: ExportStrand[]): string {
  const ids: number[][] = [];
  const idAt = new Map<string, number>(); // "scaffold:pairKey" or "staple:pairKey" -> id
  let first = 0;

  for (const strand of strands) {
    const n = strand.nucleotides.length;
    const strandIds = strand.nucleotides.map((_, k) => first + n - 1 - k);

    strand.nucleotides.forEach((nt, k) => {
      if (nt.pairKey !== undefined) {
        idAt.set(`${strand.type}:${nt.pairKey}`, strandIds[k]);
      }
    });

    ids.push(strandIds);
    first += n;
  }

  const oxStrands = strands.map((strand, s) => {
    const strandIds = ids[s];
    const n = strandIds.length;
    const partnerType = strand.type === "scaffold" ? "staple" : "scaffold";

    //A monomer is oxView's word for one nucleotide.
    const monomers = strand.nucleotides.map((nt, k) => {
      // n3 is the next base along the strand, n5 the previous one (wrap round if circular)
      let n3 = k < n - 1 ? strandIds[k + 1] : undefined;
      let n5 = k > 0 ? strandIds[k - 1] : undefined;
      if (strand.circular) {
        n3 ??= strandIds[0];
        n5 ??= strandIds[n - 1];
      }

      // partner on the other strand at the same position (spacers have none)
      const bp = nt.pairKey === undefined ? undefined : idAt.get(`${partnerType}:${nt.pairKey}`);

      return {
        id: strandIds[k],
        type: nt.base,
        class: "DNA",
        p: nt.position,
        a1: nt.a1,
        a3: nt.a3,
        n3,
        n5,
        bp,
        cluster: 1,
        color: strand.colour,
      };
    });

    return {
      id: s,
      end3: strandIds[n - 1],
      end5: strandIds[0],
      class: "NucleicAcidStrand",
      monomers,
    };
  });

  const box = boxSize(strands);
  return JSON.stringify({
    date: new Date().toISOString(),
    box: [box, box, box],
    systems: [{ id: 0, strands: oxStrands }],
    forces: [],
    selections: [],
  });
}

// for the export buttons
export function exportOxdna(design: Design) {
  const strands = buildExportStrands(design);
  return {
    top: toTop(strands),
    dat: toDat(strands),
    oxview: toOxview(strands),
  };
}
