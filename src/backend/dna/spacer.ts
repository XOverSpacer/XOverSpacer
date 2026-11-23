import type { Base, SequenceBase, StrandType } from "./design";

export const SCAFFOLD_FILL_BASE = "N";

export function defaultSpacerBase(strandType: StrandType): SequenceBase {
  return strandType === "scaffold" ? SCAFFOLD_FILL_BASE : "T";
}

// the bases stored on a crossover of this strand type:
// the given bases, or `spacer` copies of the strand type's default base
export function resolveSpacerBases(
  strandType: StrandType,
  spacer: readonly Base[] | number,
): SequenceBase[] {
  if (typeof spacer !== "number") {
    return [...spacer];
  }

  if (!Number.isInteger(spacer) || spacer < 0) {
    throw new Error(`Invalid spacer count: ${spacer}`);
  }

  return Array.from({ length: spacer }, () => defaultSpacerBase(strandType));
}

// number of bases in a spacer that are filled from the scaffold sequence
export function countScaffoldFill(spacer: readonly SequenceBase[]): number {
  return spacer.filter((base) => base === SCAFFOLD_FILL_BASE).length;
}
