import type { Base, Design, BaseRef, Domain, ScaffoldSequence, Strand } from "../design";
import type { CrossoverRef } from "../slice";
import { countScaffoldFill, resolveSpacerBases } from "../spacer";
import { assignScaffoldSeq, getStrandRoute, positionKey } from "./sequenceAssignment";

// Convert a DNA sequence string into validated Base value
export function parseSequence(sequence: string): Base[] {
  // clean the import the required format
  const cleaned = sequence.replace(/\s/g, "").toUpperCase();
  const bases: Base[] = [];

  for (const base of cleaned) {
    if (base !== "A" && base !== "T" && base !== "C" && base !== "G") {
      throw new Error(`Invalid DNA base: ${base}`);
    }

    bases.push(base);
  }

  return bases;
}

// helpder function to check whether a base position is inside a domain
function isBaseInDomain(base: BaseRef, domain: Domain): boolean {
  return base.helixId === domain.helixId && base.index >= domain.start && base.index <= domain.end;
}

// calculate the number of nucleotides used by all scaffold strands
// insertions add nucleotides and deletions remove nucleotides
export function getScaffoldLength(design: Design, scaffoldId: number): number {
  const scaffold = design.strands.find((s) => s.id === scaffoldId && s.type === "scaffold");
  if (scaffold === undefined) {
    throw new Error(`Scaffold strand ${scaffoldId} not found`);
  }

  const scaffoldDomains = scaffold.domains;
  let length = scaffoldDomains.reduce(
    (total, domain) => total + (domain.end - domain.start + 1),
    0,
  );

  // add to length if there is valid insertion
  for (const insertion of design.insertions) {
    const isOnScaffold = scaffoldDomains.some((domain) => isBaseInDomain(insertion, domain));

    if (isOnScaffold) {
      length += insertion.count;
    }
  }

  for (const deletion of design.deletions) {
    const isOnScaffold = scaffoldDomains.some((domain) => isBaseInDomain(deletion, domain));

    if (isOnScaffold) {
      length -= 1;
    }
  }

  return length;
}

// number of N spacer bases on in a scaffold
export function getScaffoldFillLength(design: Design, scaffoldId: number): number {
  const scaffold = design.strands.find((s) => s.id === scaffoldId && s.type === "scaffold");
  if (scaffold === undefined) {
    throw new Error(`Scaffold strand ${scaffoldId} not found`);
  }

  return scaffold.crossovers.reduce((total, c) => total + countScaffoldFill(c.spacer), 0);
}

// every nucleotide position a staple sits on
function getStapledPositions(design: Design): Set<string> {
  const stapled = new Set<string>();

  for (const strand of design.strands) {
    if (strand.type !== "staple") {
      continue;
    }

    for (const position of getStrandRoute(design, strand)) {
      stapled.add(positionKey(position.helixId, position.index, position.insertionOffset));
    }
  }

  return stapled;
}

// number of staple bases left with no scaffold to pair with if this scaffold is given this sequence.
// N spacers use up the sequence, so the scaffold can end before the 3' end of its route:
// losing positions with no staple costs nothing, losing stapled ones leaves the staples unpaired
export function countUnpairedStapleBases(
  design: Design,
  scaffold: Strand,
  scaffoldSequence: ScaffoldSequence,
  stapled: Set<string> = getStapledPositions(design),
): number {
  const { unassigned } = assignScaffoldSeq(design, scaffold, scaffoldSequence);

  return unassigned.filter((position) =>
    stapled.has(positionKey(position.helixId, position.index, position.insertionOffset)),
  ).length;
}

// unpaired staple bases across every scaffold with an assigned sequence,
// as they are now and as they would be after setting `spacer` on the given crossovers
export function getUnpairedStapleBasesAfterSpacers(
  design: Design,
  refs: readonly CrossoverRef[],
  spacer: readonly Base[] | number,
): { before: number; after: number } {
  const result = { before: 0, after: 0 };
  if (design.scaffoldSequences === undefined) {
    return result;
  }

  const selected = new Set(refs.map((ref) => `${ref.strandId}:${ref.crossoverId}`));
  const newSpacer = resolveSpacerBases("scaffold", spacer);
  const stapled = getStapledPositions(design);

  for (const strand of design.strands) {
    const scaffoldSequence = design.scaffoldSequences[strand.id];
    if (strand.type !== "scaffold" || scaffoldSequence === undefined) {
      continue;
    }

    const changed: Strand = {
      ...strand,
      crossovers: strand.crossovers.map((crossover) =>
        selected.has(`${strand.id}:${crossover.crossoverId}`)
          ? { ...crossover, spacer: newSpacer }
          : crossover,
      ),
    };

    result.before += countUnpairedStapleBases(design, strand, scaffoldSequence, stapled);
    result.after += countUnpairedStapleBases(design, changed, scaffoldSequence, stapled);
  }

  return result;
}

// creates a scaffold sequence assignment from a DNA sequence and starting point
export function createScaffoldSeq(
  sequence: string,
  startingPoint: number,
  design: Design,
  scaffoldId: number, //this is just strand id
): ScaffoldSequence {
  const bases = parseSequence(sequence);

  if (bases.length === 0) {
    throw new Error("DNA sequence cannot be empty");
  }

  if (startingPoint < 0 || startingPoint >= bases.length) {
    throw new Error("Starting point is outside the sequence");
  }

  const requiredLength = getScaffoldLength(design, scaffoldId);

  if (bases.length < requiredLength) {
    throw new Error(
      `Scaffold sequence is too short: requires ${requiredLength} bases, but only ${bases.length} were provided`,
    );
  }

  return {
    sequence: bases,
    startingPoint,
  };
}
