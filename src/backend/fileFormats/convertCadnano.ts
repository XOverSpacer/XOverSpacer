import type {
  BaseRef,
  Crossover,
  Design,
  Domain,
  Helix,
  Insertion,
  Lattice,
  Strand,
  StrandType,
} from "../dna";
import { ImportError } from "./parseCadnano";
import type { CadnanoFile, CadnanoVstrand, CadnanoColor } from "./types";

// the base being visted via tracing
type TracedBase = BaseRef;

// a strand (orded list of traced bases)
interface TracedStrand {
  type: StrandType;
  bases: TracedBase[]; // ordered 5' -> 3'
  circular: boolean;
}

// error for ambiguous lattice type
// thrown when we cannot infer the type of the lattice from number of bases alone
export class LatticeImportError extends ImportError {
  constructor(message: string) {
    super(message);
    this.name = "LatticeImportError";
  }
}

// Decides the lattice from helix length
export function pickLattice(numBases: number, chosen?: Lattice): Lattice {
  const isSquare = numBases % 32 === 0;
  const isHoneycomb = numBases % 21 === 0;

  if (chosen !== undefined) {
    if (chosen === "square" && !isSquare) {
      throw new ImportError(`Helix length ${numBases} is not compatible with square lattice`);
    }

    if (chosen === "honeycomb" && !isHoneycomb) {
      throw new ImportError(`Helix length ${numBases} is not compatible with honeycomb lattice`);
    }

    return chosen;
  }

  if (isSquare && !isHoneycomb) {
    return "square";
  }

  if (!isSquare && isHoneycomb) {
    return "honeycomb";
  }

  if (isSquare && isHoneycomb) {
    throw new LatticeImportError(
      `Unable to determine if lattice is square or honeycomb: helix length ${numBases} is compatible with both`,
    );
  }

  throw new ImportError(`Helix length ${numBases} is not compatible with a supported lattice`);
}

// Bulid helix
export function buildHelices(vstrands: CadnanoVstrand[]): Helix[] {
  return vstrands.map((v) => ({
    id: v.num,
    row: v.row,
    col: v.col,
    numPositions: v.scaf.length,
  }));
}

/**
 * Finds a strand's colour from the colour list
 */
export function getColour(
  vstrands: CadnanoVstrand[],
  fivePrime: BaseRef,
  type: StrandType,
): number | undefined {
  const vstrand = vstrands.find((v) => v.num === fivePrime.helixId);

  if (vstrand === undefined) {
    return undefined;
  }

  let colours: CadnanoColor[];
  if (type === "staple") {
    colours = vstrand.stap_colors;
  } else {
    colours = vstrand.scaf_colors;
  }

  const colourString = colours.find(([baseIndex]) => baseIndex === fivePrime.index);

  return colourString?.[1];
}

// Collects insertions and deletions from every helix
// loop[i] > 0 means an insertion at position i
// skip[i] === -1 means an skip at position i
export function getInsertionsAndDeletions(vstrands: CadnanoVstrand[]): {
  insertions: Insertion[];
  deletions: BaseRef[];
} {
  const insertions: Insertion[] = [];
  const deletions: BaseRef[] = [];

  for (const v of vstrands) {
    for (let i = 0; i < v.loop.length; i++) {
      if (v.loop[i] > 0) {
        insertions.push({
          helixId: v.num,
          index: i,
          count: v.loop[i],
        });
      }

      if (v.skip[i] === -1) {
        deletions.push({
          helixId: v.num,
          index: i,
        });
      }
    }
  }

  return { insertions, deletions };
}

//Helper
// Check if two bases are next to each other on the same helix
function isNextOnHelix(a: TracedBase, b: TracedBase): boolean {
  const sameHelix = a.helixId === b.helixId;
  const nextToEachOther = Math.abs(a.index - b.index) === 1;

  return sameHelix && nextToEachOther;
}

// finding all DNA strands in a caDNAno file and arranging their bases in 5' -> 3' order
export function traceStrands(vstrands: CadnanoVstrand[], kind: "scaf" | "stap"): TracedStrand[] {
  const type: StrandType = kind === "scaf" ? "scaffold" : "staple";

  // Store helices by their number for easy lookup
  const helices = new Map<number, CadnanoVstrand>();
  for (const v of vstrands) {
    helices.set(v.num, v);
  }

  const visited = new Set<string>();
  const strands: TracedStrand[] = [];

  // Follow the next base links until reaching the end or a visited base
  const strandFind = (helixId: number, index: number): TracedBase[] => {
    const bases: TracedBase[] = [];
    let h = helixId;
    let i = index;

    while (h !== -1 && !visited.has(`${h},${i}`)) {
      // Mark the base as visited and add it to the strand
      visited.add(`${h},${i}`);
      bases.push({ helixId: h, index: i });

      // move to the next base using its caDNAno link
      const [, , nextHelix, nextBase] = helices.get(h)![kind][i];
      h = nextHelix;
      i = nextBase;
    }

    return bases;
  };

  // Find linear strands starting from 5' end
  for (const v of vstrands) {
    for (let i = 0; i < v[kind].length; i++) {
      const [prevHelix, , nextHelix] = v[kind][i];

      // A 5' end has no previous base but has a next base
      if (prevHelix === -1 && nextHelix !== -1) {
        strands.push({
          type,
          bases: strandFind(v.num, i),
          circular: false,
        });
      }
    }
  }

  // Find circular strands from linked bases that have not been visited
  for (const v of vstrands) {
    for (let i = 0; i < v[kind].length; i++) {
      const [prevHelix] = v[kind][i];

      if (prevHelix !== -1 && !visited.has(`${v.num},${i}`)) {
        const bases = strandFind(v.num, i);

        // Circular strands have no fixed starting point.
        // Find where a new domain starts
        const k = bases.findIndex((base, j) => {
          const previousBase = bases[(j - 1 + bases.length) % bases.length];
          return !isNextOnHelix(previousBase, base);
        });

        // Start at the domain boundary, or index 0 if none is found
        const start = k === -1 ? 0 : k;

        // rotate the bases so the list begins at domain boundary
        strands.push({
          type,
          bases: [...bases.slice(start), ...bases.slice(0, start)],
          circular: true,
        });
      }
    }
  }

  return strands;
}

// Groups an ordered list of bases into domains
export function toDomains(bases: TracedBase[], type: StrandType): Domain[] {
  const domains: Domain[] = [];
  let first = 0; // position in bases where the current domain starts

  for (let i = 1; i <= bases.length; i++) {
    // still on the same domain, keep going
    if (i < bases.length && isNextOnHelix(bases[i - 1], bases[i])) {
      continue;
    }

    // the domain ends at bases[i - 1]
    const fivePrime = bases[first];
    const threePrime = bases[i - 1];

    let forward = false;
    // one base has no direction, so use caDNAno's rule
    if (fivePrime.index === threePrime.index) {
      const evenHelix = fivePrime.helixId % 2 === 0;
      //scaffold on an even helix
      if (type === "scaffold" && evenHelix) {
        forward = true;
      }
      // staple on an odd helix
      if (type === "staple" && !evenHelix) {
        forward = true;
      }
    } else if (threePrime.index > fivePrime.index) {
      forward = true;
    }

    // start is always the smaller index
    let start = 0;
    let end = 0;
    if (forward) {
      start = fivePrime.index;
      end = threePrime.index;
    } else {
      start = threePrime.index;
      end = fivePrime.index;
    }

    domains.push({ helixId: fivePrime.helixId, start, end, forward });
    first = i;
  }

  return domains;
}

// Creates one crossover per gap between neighbouring domains
// (circular strands get one more, from the last domain back to the first)
export function findCrossovers(domains: Domain[], circular: boolean, firstId = 0): Crossover[] {
  const crossovers: Crossover[] = [];

  // one crossover between each pair of neighbour domains
  for (let k = 0; k < domains.length - 1; k++) {
    crossovers.push({ crossoverId: firstId + crossovers.length, afterDomainIndex: k, spacer: [] });
  }

  //loop also joins the last domain back to the first
  if (circular && domains.length > 0) {
    const last = domains.length - 1;
    crossovers.push({
      crossoverId: firstId + crossovers.length,
      afterDomainIndex: last,
      spacer: [],
    });
  }

  return crossovers;
}

export function convertCadnano(file: CadnanoFile, chosen?: Lattice): Design {
  const numBases = file.vstrands[0].scaf.length;
  const lattice = pickLattice(numBases, chosen);
  const helices = buildHelices(file.vstrands);
  const { insertions, deletions } = getInsertionsAndDeletions(file.vstrands);

  const tracedStrands = [
    ...traceStrands(file.vstrands, "scaf"),
    ...traceStrands(file.vstrands, "stap"),
  ];

  // counts crossovers across all strands so every crossover id is unique
  let nextCrossoverId = 0;

  const strands: Strand[] = tracedStrands.map((traced, id) => {
    const domains = toDomains(traced.bases, traced.type);
    const crossovers = findCrossovers(domains, traced.circular, nextCrossoverId);
    nextCrossoverId += crossovers.length;

    let colour: number | undefined;
    if (!traced.circular && traced.bases.length > 0) {
      const fivePrime = traced.bases[0];
      colour = getColour(file.vstrands, fivePrime, traced.type);
    }

    return {
      id,
      type: traced.type,
      circular: traced.circular,
      domains,
      crossovers,
      colour,
    };
  });

  return {
    lattice,
    helices,
    strands,
    insertions,
    deletions,
  };
}
