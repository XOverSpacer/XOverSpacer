import type { AssignedStapleStrand, AssignedStapleBase } from "./types";

export function getStapleEndpoints(staple: AssignedStapleStrand): {
  start: AssignedStapleBase;
  end: AssignedStapleBase;
} {
  const pairedBases = staple.bases.filter(
    (base): base is AssignedStapleBase => base.type === "paired",
  );
  if (pairedBases.length === 0) {
    throw new Error(`Staple strand ${staple.strandId} has no routed bases`);
  }

  return {
    start: pairedBases[0],
    end: pairedBases[pairedBases.length - 1],
  };
}
