import type { z } from "zod";

import type {
  latticeSchema,
  strandTypeSchema,
  baseSchema,
  spacerBaseSchema,
  scaffoldSequenceSchema,
  baseRefSchema,
  insertionSchema,
  helixSchema,
  domainSchema,
  crossoverSchema,
  strandSchema,
  designSchema,
} from "./schema";

export type Lattice = z.infer<typeof latticeSchema>;
export type StrandType = z.infer<typeof strandTypeSchema>;

// DNA nucleotide bases
export type Base = z.infer<typeof baseSchema>;

// N is unknown scaffold spacer that needs to be replaced
export type SequenceBase = z.infer<typeof spacerBaseSchema>;

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

// Scaffold sequence assignment
export type ScaffoldSequence = z.infer<typeof scaffoldSequenceSchema>;

// caDNAno "loop"
export type Insertion = z.infer<typeof insertionSchema>;

// internal representation of a DNA origami design
export type Design = z.infer<typeof designSchema>;

// Base position
export type BaseRef = z.infer<typeof baseRefSchema>;

// represent helix and its position.
export type Helix = z.infer<typeof helixSchema>;

// represents a scaffold or staple strand in the design.
export type Strand = z.infer<typeof strandSchema>;

// represents a continuous section of a strand on one helix.
// start <= end always (lowest and highest base index on the helix)
export type Domain = z.infer<typeof domainSchema>;

// represents a crossover between adjacent strand domains.
export type Crossover = z.infer<typeof crossoverSchema>;
