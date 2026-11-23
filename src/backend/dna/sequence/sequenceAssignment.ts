import type { Base, Design, ScaffoldSequence, Strand, Insertion, Domain } from "../design";
import { SCAFFOLD_FILL_BASE } from "../spacer";
import type {
  StrandRoutePosition,
  AssignedScaffoldBase,
  AssignedScaffoldNuc,
  AssignedStapleStrand,
  AssignedSequence,
  AssignedSpacerBase,
  AssignedStapleBase,
  AssignedScaffoldStrand,
} from "./types";

// stands in for an N spacer base until assignScaffoldSeq gives it a base from the sequence
const PLACEHOLDER_BASE: Base = "T";

///////////////////////////////// route helper ////////////////////////////////
// checks whether a position is deleted
function isDeleted(design: Design, helixId: number, index: number): boolean {
  for (const deletion of design.deletions) {
    if (deletion.helixId === helixId && deletion.index === index) {
      return true;
    }
  }

  return false;
}

// finds the insertion at a position
function getInsertion(design: Design, helixId: number, index: number): Insertion | undefined {
  for (const insertion of design.insertions) {
    if (insertion.helixId === helixId && insertion.index === index) {
      return insertion;
    }
  }

  return undefined;
}

// helper function to generate loop parameters for forward/reverse strands
function generateSteps(forward: boolean, start: number, end: number): [number, number, number] {
  if (forward) {
    return [start, end, 1];
  } else {
    return [end, start, -1];
  }
}

// returns nucleotide positions of one domain in 5' to 3' order
export function getDomainRoute(design: Design, domain: Domain): StrandRoutePosition[] {
  const route: StrandRoutePosition[] = [];
  const [start, end, step] = generateSteps(domain.forward, domain.start, domain.end);

  for (let index = start; ; index += step) {
    if (!isDeleted(design, domain.helixId, index)) {
      const insertion = getInsertion(design, domain.helixId, index);
      let insStart = 0;
      let insEnd = 0;
      let insStep = 1;

      if (insertion) {
        [insStart, insEnd, insStep] = generateSteps(domain.forward, 0, insertion.count);
      }

      for (let offset = insStart; ; offset += insStep) {
        route.push({ helixId: domain.helixId, index, insertionOffset: offset });

        if (offset === insEnd) {
          break;
        }
      }
    }

    if (index === end) {
      break;
    }
  }

  return route;
}

// returns strand nucleotide position in 5' to 3' order
export function getStrandRoute(design: Design, strand: Strand): StrandRoutePosition[] {
  const route: StrandRoutePosition[] = [];

  for (const domain of strand.domains) {
    //Add this domain's bases to the end of the route
    // loop rather than push(...): spreading a long domain into one call exceeds the engine's argument limit
    for (const position of getDomainRoute(design, domain)) {
      route.push(position);
    }
  }
  return route;
}

// returns the crossover spacer bases inserted after the given domain
function getSpacerBases(strand: Strand, domainIndex: number): AssignedSpacerBase[] {
  const crossover = strand.crossovers.find((item) => item.afterDomainIndex === domainIndex);

  if (crossover === undefined) {
    return [];
  }

  // N is the placeholder base
  return crossover.spacer.map((base, spacerIndex) => ({
    type: "spacer",
    base: base === SCAFFOLD_FILL_BASE ? PLACEHOLDER_BASE : base,
    crossoverId: crossover.crossoverId,
    spacerIndex,
    fromScaffold: base === SCAFFOLD_FILL_BASE,
  }));
}

function buildStrandBases<T>(
  strand: Strand,
  getDomainBases: (domain: Domain) => T[],
): (T | AssignedSpacerBase)[] {
  const bases: (T | AssignedSpacerBase)[] = [];
  for (let i = 0; i < strand.domains.length; i++) {
    const domain = strand.domains[i];
    // loop rather than push(...): spreading a long domain or spacer into one call exceeds the engine's argument limit
    for (const base of getDomainBases(domain)) {
      bases.push(base);
    }
    for (const base of getSpacerBases(strand, i)) {
      bases.push(base);
    }
  }

  return bases;
}

////////////////////////// Assign scaffold ////////////////////////////
// finds every scaffold strand in the design
export function getScaffoldStrands(design: Design): Strand[] {
  const scaffolds = design.strands.filter((strand) => strand.type === "scaffold");

  if (scaffolds.length === 0) {
    throw new Error("Design has no scaffold strand");
  }

  return scaffolds;
}

// finds the sequence chosen for one scaffold strand
export function getScaffoldSequence(design: Design, scaffold: Strand): ScaffoldSequence {
  if (design.scaffoldSequences === undefined) {
    throw new Error("Scaffold sequence has not been assigned");
  }

  const scaffoldSequence = design.scaffoldSequences[scaffold.id];
  if (scaffoldSequence === undefined) {
    throw new Error(`Scaffold strand ${scaffold.id} has no sequence assigned`);
  }

  return scaffoldSequence;
}

// circular scaffolds have no real 5' end
// convertCadnano already rotated the bases so domains[0] starts at a domain boundary
// so start is 5' of domains[0]
export function getScaffoldRoute(design: Design, scaffold: Strand): StrandRoutePosition[] {
  return getStrandRoute(design, scaffold);
}

// assigns scaffold sequence bases along the scaffold route
export function assignScaffoldSeq(
  design: Design,
  scaffold: Strand,
  scaffoldSequence: ScaffoldSequence,
): AssignedScaffoldStrand {
  const { sequence, startingPoint } = scaffoldSequence;

  // domain bases from the route, spacer bases after their crossover's domain
  const fullStrand = buildStrandBases<AssignedScaffoldBase>(scaffold, (domain) =>
    getDomainRoute(design, domain).map((position) => ({
      type: "scaffold",
      helixId: position.helixId,
      index: position.index,
      insertionOffset: position.insertionOffset,
      base: sequence[0],
    })),
  );

  // N spacers may use up the spare sequence, but the route has to fit by itself
  const routedCount = fullStrand.filter((base) => base.type === "scaffold").length;
  if (routedCount > sequence.length) {
    throw new Error(
      `Scaffold sequence is too short: requires ${routedCount} bases, but only ${sequence.length} were provided`,
    );
  }

  const bases: AssignedScaffoldNuc[] = [];
  const unassigned: StrandRoutePosition[] = [];
  let sequenceOffset = 0;
  let truncated = false;

  for (const base of fullStrand) {
    // spacers with their own bases are inserted on top of the sequence; everything else uses it up
    const usesSequence = base.type === "scaffold" || base.fromScaffold;

    // the scaffold is a fixed molecule: once every base of the sequence is placed, the strand ends.
    // whatever is left of the route at the 3' end has no scaffold
    if (usesSequence && sequenceOffset === sequence.length) {
      truncated = true;
    }

    if (truncated) {
      if (base.type === "scaffold") {
        unassigned.push({
          helixId: base.helixId,
          index: base.index,
          insertionOffset: base.insertionOffset,
        });
      }
      continue;
    }

    if (usesSequence) {
      base.base = sequence[(startingPoint + sequenceOffset) % sequence.length];
      sequenceOffset++;
    }

    bases.push(base);
  }

  return { strandId: scaffold.id, bases, unassigned, truncated };
}
////////////////////////// Assign staple /////////////////////////
// returns the paired DNA base
export function pairingBase(base: Base): Base {
  if (base === "A") {
    return "T";
  }

  if (base === "T") {
    return "A";
  }

  if (base === "C") {
    return "G";
  }

  return "C";
}

// look up key for one nucleotide position
export function positionKey(helixId: number, index: number, insertionOffset: number): string {
  return `${helixId}:${index}:${insertionOffset}`;
}

// assigns bases to all staple strands using the paired scaffold bases
export function assignStaples(
  design: Design,
  scaffoldStrands: AssignedScaffoldStrand[],
): AssignedStapleStrand[] {
  const scaffoldByPosition = new Map<string, AssignedScaffoldBase>();

  for (const scaffoldStrand of scaffoldStrands) {
    for (const scaffoldBase of scaffoldStrand.bases) {
      if (scaffoldBase.type !== "scaffold") {
        continue; // spacer bases have no helix position
      }

      const key = positionKey(
        scaffoldBase.helixId,
        scaffoldBase.index,
        scaffoldBase.insertionOffset,
      );
      scaffoldByPosition.set(key, scaffoldBase);
    }
  }

  const assignedStaples: AssignedStapleStrand[] = [];

  for (const strand of design.strands) {
    if (strand.type !== "staple") {
      continue;
    }

    const bases = buildStrandBases<AssignedStapleBase>(strand, (domain) => {
      const route = getDomainRoute(design, domain);
      return route.map((position) => {
        const key = positionKey(position.helixId, position.index, position.insertionOffset);
        const scaffoldBase = scaffoldByPosition.get(key);
        return {
          type: "paired",
          helixId: position.helixId,
          index: position.index,
          insertionOffset: position.insertionOffset,
          base: scaffoldBase === undefined ? null : pairingBase(scaffoldBase.base),
        };
      });
    });

    assignedStaples.push({ strandId: strand.id, bases });
  }

  return assignedStaples;
}

// assigns the scaffold sequence -> then derives all staple sequences
export function assignSeq(design: Design): AssignedSequence {
  const scaffoldStrands: AssignedScaffoldStrand[] = [];

  for (const scaffold of getScaffoldStrands(design)) {
    const scaffoldSequence = getScaffoldSequence(design, scaffold);
    scaffoldStrands.push(assignScaffoldSeq(design, scaffold, scaffoldSequence)); // no "..."
  }

  const stapleStrands = assignStaples(design, scaffoldStrands);

  return {
    scaffoldStrands,
    stapleStrands,
  };
}
