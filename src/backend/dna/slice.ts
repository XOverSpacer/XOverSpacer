import type { Crossover, Design, Helix, Lattice, Strand, StrandType } from "./design";
import { helixOrigin } from "./geometry";

///////////
// TYPES //
///////////

export type SquareOrientation = "horizontal" | "vertical";
export type HoneycombOrientation = "vertical" | "up_right" | "down_right";
export type SliceOrientation = SquareOrientation | HoneycombOrientation;

const SQUARE_ORIENTATIONS: readonly SquareOrientation[] = ["horizontal", "vertical"];
const HONEYCOMB_ORIENTATIONS: readonly HoneycombOrientation[] = [
  "vertical",
  "up_right",
  "down_right",
];

export function latticeOrientations(lattice: Lattice): readonly SliceOrientation[] {
  return lattice === "square" ? SQUARE_ORIENTATIONS : HONEYCOMB_ORIENTATIONS;
}

export interface CrossoverRef {
  strandId: number;
  crossoverId: number;
}

// a crossover that lies in a slice, tagged with how it runs across the lattice
// and the type of the strand it belongs to
export interface SlicedCrossover extends CrossoverRef {
  orientation: SliceOrientation;
  strandType: StrandType;
}

// a cross-section plane between two neighbouring bases
export interface Slice {
  index: number; // the slice sits in the gap between base `index` and base `index + 1`
  crossovers: SlicedCrossover[];
}

// physical location of a crossover
export interface CrossoverPlacement {
  fromHelixId: number;
  toHelixId: number;
  index: number; // base index where the strand leaves the from helix
  toIndex: number; // base index where the strand enters the to helix
  fromForward: boolean; // direction the strand runs along the from helix
  toForward: boolean; // direction the strand runs along the to helix
}

// every crossover in a design, grouped by the slice it belongs to
//
// crossovers that do not lie along a row or column of one cross-section plane
// (same helix, slanted, diagonal, or not a U-turn) cannot be sliced and are listed
// under `unsliced`
export interface SliceSet {
  slices: Slice[];
  unsliced: CrossoverRef[];
}

///////////////
// FUNCTIONS //
///////////////

// resolves a crossover to its helixes and base index
// circular strands will resolve to domain[0]
export function placeCrossover(strand: Strand, crossover: Crossover): CrossoverPlacement {
  const from = strand.domains[crossover.afterDomainIndex];
  const toIndex = crossover.afterDomainIndex + 1;
  const to = strand.circular
    ? strand.domains[toIndex % strand.domains.length] // circular strand ==> loop back around
    : strand.domains[toIndex];

  if (from === undefined || to === undefined) {
    throw new Error(
      `Crossover ${crossover.crossoverId} on strand ${strand.id}: afterDomainIndex ${crossover.afterDomainIndex} is out of range`,
    );
  }

  return {
    fromHelixId: from.helixId,
    toHelixId: to.helixId,
    index: from.forward ? from.end : from.start,
    toIndex: to.forward ? to.start : to.end,
    fromForward: from.forward,
    toForward: to.forward,
  };
}

export function crossoverGap(placement: CrossoverPlacement): number | null {
  if (placement.fromForward === placement.toForward) {
    return null;
  }

  return placement.fromForward ? placement.index : placement.index - 1;
}

// gets the orientation of a crossover
// a slice is one cross-section plane, so a crossover belongs to it when both ends sit
// at the same base index and run along a lattice direction. returns null when there is
// no such plane:
//   - same helix: the link runs along the helix axis (caDNAno "gap" or wraparound)
//   - slanted: the ends are at different base indices, so it spans many planes
//   - off-lattice: the helices do not line up along any lattice direction
export function crossoverOrientation(
  design: Design,
  placement: CrossoverPlacement,
): SliceOrientation | null {
  const from = findHelix(design, placement.fromHelixId);
  const to = findHelix(design, placement.toHelixId);

  if (from.id === to.id || placement.index !== placement.toIndex) {
    return null;
  }

  return design.lattice === "square" ? squareOrientation(from, to) : honeycombOrientation(from, to);
}

// same column or row in a grid
function squareOrientation(from: Helix, to: Helix): SquareOrientation | null {
  if (from.row === to.row) {
    return "horizontal";
  }

  if (from.col === to.col) {
    return "vertical";
  }

  return null;
}

// slope of the two honeycomb diagonals, 30 degrees off horizontal
const HONEYCOMB_DIAGONAL_SLOPE = 1 / Math.sqrt(3);
const SLOPE_TOLERANCE = 1e-6;

//   /\
//  |  | --> honeycomb orientation
//   \/
function honeycombOrientation(from: Helix, to: Helix): HoneycombOrientation | null {
  const a = helixOrigin("honeycomb", from.row, from.col);
  const b = helixOrigin("honeycomb", to.row, to.col);
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  if (Math.abs(dx) < SLOPE_TOLERANCE) {
    return "vertical";
  }

  const slope = dy / dx;
  if (Math.abs(Math.abs(slope) - HONEYCOMB_DIAGONAL_SLOPE) < SLOPE_TOLERANCE) {
    return slope > 0 ? "up_right" : "down_right";
  }

  return null;
}

// slices are sorted by where they sit along the helices
export function computeSlices(design: Design): SliceSet {
  const byIndex = new Map<number, Slice>();
  const unsliced: CrossoverRef[] = [];

  for (const strand of design.strands) {
    for (const crossover of strand.crossovers) {
      const placement = placeCrossover(strand, crossover);
      const orientation = crossoverOrientation(design, placement);
      const gap = crossoverGap(placement);
      const ref: CrossoverRef = {
        strandId: strand.id,
        crossoverId: crossover.crossoverId,
      };

      // no slice plane for this crossover -> keep it aside
      if (orientation === null || gap === null) {
        unsliced.push(ref);
        continue;
      }

      // fetch from slice, initialise if not existing
      let slice = byIndex.get(gap);
      if (slice === undefined) {
        slice = { index: gap, crossovers: [] };
        byIndex.set(gap, slice);
      }

      // add crossover to slice
      slice.crossovers.push({ ...ref, orientation, strandType: strand.type });
    }
  }

  return {
    slices: [...byIndex.values()].toSorted((a, b) => a.index - b.index),
    unsliced,
  };
}

// narrows every slice to the crossovers whose orientation and strand type are both visible,
// dropping slices left with none. this is a view filter, so this never touches selection state
export function visibleSlices(
  set: SliceSet,
  orientations: ReadonlySet<SliceOrientation>,
  strandTypes: ReadonlySet<StrandType>,
): Slice[] {
  return set.slices
    .map((slice) => ({
      ...slice,
      crossovers: slice.crossovers.filter(
        (c) => orientations.has(c.orientation) && strandTypes.has(c.strandType),
      ),
    }))
    .filter((slice) => slice.crossovers.length > 0);
}

// names a slice by the two bases it sits between, e.g. "15|16"
export function sliceLabel(index: number): string {
  return `${index}|${index + 1}`;
}

export interface SliceSelection {
  slices: ReadonlySet<number>; // indices of selected slices
  crossovers: ReadonlySet<number>; // crossover ids (unique across the design) of selected crossovers
}

export function pruneSelection(
  set: SliceSet,
  orientations: ReadonlySet<SliceOrientation>,
  strandTypes: ReadonlySet<StrandType>,
  selection: SliceSelection,
): SliceSelection {
  const shown = visibleSlices(set, orientations, strandTypes);
  const shownSlices = new Set(shown.map((s) => s.index));
  const shownCrossovers = new Set(shown.flatMap((s) => s.crossovers.map((c) => c.crossoverId)));

  return {
    slices: new Set([...selection.slices].filter((i) => shownSlices.has(i))),
    crossovers: new Set([...selection.crossovers].filter((k) => shownCrossovers.has(k))),
  };
}

// finds a helix from its helixId
export function findHelix(design: Design, helixId: number): Helix {
  const helix = design.helices.find((h) => h.id === helixId);
  if (helix === undefined) {
    throw new Error(`Helix ${helixId} not found in design`);
  }

  return helix;
}
