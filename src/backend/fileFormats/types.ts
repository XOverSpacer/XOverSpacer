// caDNAno link format: [prevHelix, prevBase, nextHelix, nextBase]
export type CadnanoLink = [number, number, number, number];

// caDNAno color entry: [baseIndex, color]
export type CadnanoColor = [number, number];

/**
 * Represents a single helix in a caDNAno design.
 */
export interface CadnanoVstrand {
  // Unique helix identifier
  num: number;

  // Position of the helix in the caDNAno lattice
  row: number;
  col: number;

  // Scaffold and staple connectivity for each base position
  scaf: CadnanoLink[];
  stap: CadnanoLink[];

  // Insertions and deletions at each base position
  loop: number[];
  skip: number[];

  // Additional loop data from caDNAno
  scafLoop: unknown[];
  stapLoop: unknown[];

  // Color annotations stored as [baseIndex, color]
  scaf_colors: CadnanoColor[];
  stap_colors: CadnanoColor[];
}

/**
 * Parsed caDNAno file containing the design name and its helices.
 */
export interface CadnanoFile {
  name: string;
  vstrands: CadnanoVstrand[];
}
