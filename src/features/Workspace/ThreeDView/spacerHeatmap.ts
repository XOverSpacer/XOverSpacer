import type { Design } from "@/backend/dna";
import { makeHexColourScale, pickColour } from "@/utils/colourSelection";

export interface SpacerHeatmap {
  max: number;
  colours: string[];
}

// colour scale for the staple spacer heatmap: 0 up to the longest staple spacer in the design
export function stapleSpacerHeatmap(design: Design, baseColours: string[]): SpacerHeatmap {
  let max = 0;
  for (const strand of design.strands) {
    if (strand.type !== "staple") continue;
    for (const crossover of strand.crossovers) {
      max = max > crossover.spacer.length ? max : crossover.spacer.length;
    }
  }

  // make a colour scale from 0~max
  return { max, colours: makeHexColourScale(max + 1, baseColours) };
}

// colour for a spacer of the given length. 0 is also the colour of the rest of the strand
export function spacerColour(heatmap: SpacerHeatmap, spacerLength: number): string {
  return pickColour(Math.min(spacerLength, heatmap.max), heatmap.max + 1, heatmap.colours);
}
