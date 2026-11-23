import {
  parseSequence,
  resolveSpacerBases,
  SCAFFOLD_FILL_BASE,
  type Base,
  type SequenceBase,
  type StrandType,
} from "@/backend/dna";

export type SpacerResolution =
  // spacer is the typed bases, or a count to fill with each strand's default base
  | { ok: true; spacer: Base[] | number; length: number; fromSequence: boolean }
  | { ok: false; error: string | null };

export function resolveSpacer(sequence: string, count: number | string): SpacerResolution {
  let bases: Base[];
  try {
    bases = parseSequence(sequence);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  if (bases.length > 0) {
    return { ok: true, spacer: bases, length: bases.length, fromSequence: true };
  }

  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
    return { ok: false, error: null };
  }

  return { ok: true, spacer: count, length: count, fromSequence: false };
}

export interface CurrentSpacer {
  strandType: StrandType;
  spacer: readonly SequenceBase[];
}

// true when every selected crossover already carries what the entered spacer would give it
export function spacersMatch(
  current: readonly CurrentSpacer[],
  proposed: readonly Base[] | number,
): boolean {
  if (current.length === 0) return false;
  return current.every(({ strandType, spacer }) => {
    const wanted = resolveSpacerBases(strandType, proposed);
    return spacer.length === wanted.length && spacer.every((base, i) => base === wanted[i]);
  });
}

export interface SpacerPreload {
  count: number | string;
  sequence: string;
}

const BLANK_PRELOAD: SpacerPreload = { count: "", sequence: "" };

// what the spacer fields start as for the selected crossovers
// the spacer they all already carry, or blank when they differ or have none
export function preloadSpacerInput(current: readonly CurrentSpacer[]): SpacerPreload {
  const first = current[0];
  if (first === undefined || first.spacer.length === 0) return BLANK_PRELOAD;

  // every crossover holds its own default fill (N's on scaffold, T's on staples),
  // which is what a count gives
  const length = first.spacer.length;
  if (spacersMatch(current, length)) return { count: length, sequence: "" };

  // otherwise only a sequence they all share can be shown, and N can't be typed
  const sequence = first.spacer.join("");
  if (sequence.includes(SCAFFOLD_FILL_BASE)) return BLANK_PRELOAD;
  if (current.every(({ spacer }) => spacer.join("") === sequence)) return { count: 0, sequence };

  return BLANK_PRELOAD;
}

// what a count-only spacer will be filled with (for count-only placeholders)
export function defaultSpacerHint(strandTypes: readonly StrandType[], count: number | string) {
  const hasScaffold = strandTypes.includes("scaffold");
  const hasStaple = strandTypes.includes("staple");

  if (typeof count !== "number" || count <= 0) {
    if (hasScaffold && hasStaple) {
      return "(Optional) Filled from the scaffold sequence on scaffold, T's on staples";
    }
    if (hasScaffold) return "(Optional) Filled from the scaffold sequence";
    return "(Optional) Defaults to T's";
  }

  const run = (base: string, max: number) =>
    `${base.repeat(Math.min(count, max))}${count > max ? "..." : ""}`;

  if (hasScaffold && hasStaple) return `${run("N", 8)} on scaffold, ${run("T", 8)} on staples`;
  return run(hasScaffold ? "N" : "T", 20);
}
