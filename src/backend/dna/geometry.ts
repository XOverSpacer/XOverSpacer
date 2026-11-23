import type { Crossover, Design, Helix, Lattice, Point3D, Strand } from "./design";

// Radius (nm)
export const HELIX_RADIUS = 1.125;

// Distance between neighbouring bases
export const RISE_PER_BASE = 0.34;

// when x = col and y = -row, z runs along -z
export const Z_DIRECTION = -1;

// base position -> z coordinate on a helix
export function indexToZ(position: number): number {
  return Z_DIRECTION * position * RISE_PER_BASE;
}

// Amount added to each side of the design bounding box
export const BOUNDS_PADDING = 0.1;

// how far (as a percent) the strand is pushed from the center of the helix
export const STRAND_OFFSET_FRACTION = 0.15;

// direction the strand is pushed in from the center of the helix
const STRAND_OFFSET_DIR = { x: Math.SQRT1_2, y: Math.SQRT1_2 };

/**
 * Calculates where a helix starts from its lattice position
 *
 *  square: x = col * 2r, y = -row * 2r
 * honeycomb: x = col * r * sqrt(3), y = -(row * 3r + (odd position ? r : 0))
 *  z = 0
 */
export function helixOrigin(lattice: Lattice, row: number, col: number): Point3D {
  const r = HELIX_RADIUS;

  if (lattice === "square") {
    return { x: col * 2 * r, y: 0 - row * 2 * r, z: 0 };
  } else if (lattice === "honeycomb") {
    // every second helix is shifted down by r
    const isOdd = (row + col) % 2 !== 0;
    const y = row * 3 * r + (isOdd ? r : 0);
    return { x: col * r * Math.sqrt(3), y: 0 - y, z: 0 };
  }

  throw new Error(`Unknown lattice ${String(lattice)}`);
}

// xy extent of a helix bundle (nm)
export interface Bounds2D {
  botLeftCorner: Point3D;
  topRightCorner: Point3D;
}

// the rectangle that contains the current design
export function designBounds(design: Design): Bounds2D {
  if (design.helices.length === 0) {
    throw new Error(`Design has no helices`);
  }

  const r = HELIX_RADIUS;

  // loop rather than Math.min(...xs): spreading a large array into one call exceeds the engine's argument limit
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const h of design.helices) {
    const o = helixOrigin(design.lattice, h.row, h.col);
    if (o.x < minX) minX = o.x;
    if (o.y < minY) minY = o.y;
    if (o.x > maxX) maxX = o.x;
    if (o.y > maxY) maxY = o.y;
  }

  return {
    botLeftCorner: {
      x: minX - (1 + BOUNDS_PADDING) * r,
      y: minY - (1 + BOUNDS_PADDING) * r,
      z: 0,
    },
    topRightCorner: {
      x: maxX + (1 + BOUNDS_PADDING) * r,
      y: maxY + (1 + BOUNDS_PADDING) * r,
      z: 0,
    },
  };
}

// calculates 3d coordinates of a base
// z axis is centered to middle of each cylinder
export function basePosition(lattice: Lattice, helix: Helix, index: number): Point3D {
  if (index < 0 || index >= helix.numPositions) {
    throw new Error(`Base index ${index} is out of range for helix ${helix.id}`);
  }

  const origin = helixOrigin(lattice, helix.row, helix.col);

  return {
    x: origin.x,
    y: origin.y,
    z: indexToZ(index + 0.5),
  };
}

// where to draw the strand's base
export function strandBasePosition(
  lattice: Lattice,
  helix: Helix,
  index: number,
  forward: boolean,
): Point3D {
  const p = basePosition(lattice, helix, index);
  const offset = HELIX_RADIUS * STRAND_OFFSET_FRACTION * (forward ? 1 : -1);

  return {
    x: p.x + STRAND_OFFSET_DIR.x * offset,
    y: p.y + STRAND_OFFSET_DIR.y * offset,
    z: p.z,
  };
}

export interface StrandSegment {
  from: Point3D;
  to: Point3D;
  isJump: boolean;
  // true when the base at either end is deleted. always false for jumps
  isDeletion: boolean;
  crossover: Crossover | null;
}

export interface StrandGeometry {
  // straight pieces between neighbouring bases, and the jumps between domains
  segments: StrandSegment[];
  // positions of the bases that carry an insertion, in strand order
  insertedPoints: Point3D[];
  // position of the last base that is not deleted, null when every base is deleted
  threePrimeEnd: Point3D | null;
}

// Deleted bases keep their place in the strand
// a segment along the helix into or out of one is marked `isDeletion`
// so that it can be drawn differently from the rest of the strand
export function strandSegments(design: Design, strand: Strand): StrandGeometry {
  const helixById = new Map(design.helices.map((h) => [h.id, h]));
  const crossoverAfter = new Map(strand.crossovers.map((c) => [c.afterDomainIndex, c]));

  const deleted = new Set(design.deletions.map((d) => `${d.helixId},${d.index}`));
  const inserted = new Set(design.insertions.map((ins) => `${ins.helixId},${ins.index}`));
  const insertedPoints: Point3D[] = [];
  let threePrimeEnd: Point3D | null = null;

  // one entry per base of each domain, including the deleted ones
  // forward domains run start -> end, reverse domains run end -> start
  const domainPoints = strand.domains.map((domain) => {
    const helix = helixById.get(domain.helixId);
    if (helix === undefined) {
      throw new Error(`Strand ${strand.id} refers to unknown helix ${domain.helixId}`);
    }

    const step = domain.forward ? 1 : -1;
    const first = domain.forward ? domain.start : domain.end;
    const last = domain.forward ? domain.end : domain.start;
    const points: { p: Point3D; isDeleted: boolean }[] = [];
    for (let i = first; i !== last + step; i += step) {
      const isDeleted = deleted.has(`${domain.helixId},${i}`);
      const p = strandBasePosition(design.lattice, helix, i, domain.forward);
      points.push({ p, isDeleted });
      if (isDeleted) continue;

      threePrimeEnd = p;

      if (inserted.has(`${domain.helixId},${i}`)) {
        insertedPoints.push(p);
      }
    }
    return points;
  });

  const segments: StrandSegment[] = [];
  const numDomains = strand.domains.length;

  for (let d = 0; d < numDomains; d++) {
    const points = domainPoints[d];
    for (let i = 0; i + 1 < points.length; i++) {
      const from = points[i];
      const to = points[i + 1];
      segments.push({
        from: from.p,
        to: to.p,
        isJump: false,
        isDeletion: from.isDeleted || to.isDeleted,
        crossover: null,
      });
    }

    // jump to the next domain. circular strands wrap back around to the first
    const next = d + 1 < numDomains ? d + 1 : strand.circular ? 0 : null;
    if (next === null || strand.domains[next].helixId === strand.domains[d].helixId) {
      continue;
    }
    const from = points[points.length - 1];
    const to = domainPoints[next][0];
    segments.push({
      from: from.p,
      to: to.p,
      isJump: true,
      isDeletion: false, // jumps always false
      crossover: crossoverAfter.get(d) ?? null,
    });
  }

  return { segments, insertedPoints, threePrimeEnd };
}

// a run of consecutive base indices on one helix (inclusive)
export interface IndexInterval {
  start: number;
  end: number;
}

export function helixIntervals(design: Design): Map<number, IndexInterval[]> {
  const coverage = new Map<number, Uint8Array>();
  for (const helix of design.helices) {
    coverage.set(helix.id, new Uint8Array(helix.numPositions));
  }

  for (const strand of design.strands) {
    for (const domain of strand.domains) {
      const cover = coverage.get(domain.helixId);
      if (cover === undefined) {
        throw new Error(`strand ${strand.id} refers to unknown helix ${domain.helixId}`);
      }
      const bit = domain.forward ? 1 : 2; // set 1 bit if forward, otherwise 2 bit
      const last = Math.min(domain.end, cover.length - 1);
      for (let i = domain.start; i <= last; i++) {
        cover[i] |= bit;
      }
    }
  }

  const intervals = new Map<number, IndexInterval[]>();
  for (const [helixId, cover] of coverage) {
    const runs: IndexInterval[] = [];
    let start = -1;
    for (let i = 0; i <= cover.length; i++) {
      const paired = i < cover.length && cover[i] === 3;
      if (paired && start < 0) {
        start = i;
      } else if (!paired && start >= 0) {
        runs.push({ start, end: i - 1 });
        start = -1;
      }
    }
    if (runs.length > 0) intervals.set(helixId, runs);
  }

  return intervals;
}
