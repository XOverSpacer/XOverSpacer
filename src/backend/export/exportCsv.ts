import { assignSeq, getStapleEndpoints } from "../dna";
import type { Design } from "../dna/design";

// build the export csv in required format
export function buildCsv(design: Design): string {
  // check and assign sequence
  if (design.scaffoldSequences === undefined) {
    throw new Error("No scaffold sequence has been assigned");
  }

  const assignedSequence = assignSeq(design);
  const lines: string[] = ["Start,End,Sequence,Length,Color"];

  // build a strand lookup map to avoid searching the full strand list for every staple
  const strandsById = new Map(design.strands.map((strand) => [strand.id, strand]));

  // construct csv rows and construct one row for each staple
  for (const staple of assignedSequence.stapleStrands) {
    if (staple.bases.length === 0) {
      continue;
    }

    const stapleStrand = strandsById.get(staple.strandId);
    if (stapleStrand === undefined) {
      throw new Error(`Cannot find staple strand ${staple.strandId}`);
    }

    // find the data for each row
    const { start: firstBase, end: lastBase } = getStapleEndpoints(staple);
    const start = `${firstBase.helixId}[${firstBase.index}]`;
    const end = `${lastBase.helixId}[${lastBase.index}]`;

    const sequence = staple.bases.map((base) => base.base ?? "?").join("");
    const color =
      stapleStrand.colour === undefined
        ? ""
        : `#${stapleStrand.colour.toString(16).padStart(6, "0")}`;

    lines.push(`${start},${end},${sequence},${sequence.length},${color}`);
  }

  return lines.join("\n");
}
