import { z } from "zod";

export const latticeSchema = z.enum(["square", "honeycomb"]);
export const strandTypeSchema = z.enum(["scaffold", "staple"]);

// DNA nucleotide bases
export const baseSchema = z.enum(["A", "C", "G", "T"]);
// N is a placeholder for scaffold spacers
export const spacerBaseSchema = z.enum(["A", "C", "G", "T", "N"]);

// Scaffold sequence assignment
export const scaffoldSequenceSchema = z.object({
  sequence: z.array(baseSchema).min(1),
  startingPoint: z.number().int().nonnegative(),
});

// Base position
export const baseRefSchema = z.object({
  helixId: z.number().int(),
  index: z.number().int().nonnegative(),
});

// caDNAno "loop"
export const insertionSchema = baseRefSchema.extend({
  count: z.number().int().positive(),
});

// represent helix and its position.
export const helixSchema = z.object({
  id: z.number().int(),
  row: z.number().int(),
  col: z.number().int(),
  numPositions: z.number().int().positive(),
});

// represents a continuous section of a strand on one helix.
// start <= end always (lowest and highest base index on the helix)
export const domainSchema = z.object({
  helixId: z.number().int(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  forward: z.boolean(),
});

// represents a crossover between adjacent strand domains.
export const crossoverSchema = z.object({
  crossoverId: z.number().int(),
  afterDomainIndex: z.number().int().nonnegative(),
  spacer: z.array(spacerBaseSchema),
});

// represents a scaffold or staple strand in the design.
export const strandSchema = z.object({
  id: z.number().int(),
  type: strandTypeSchema,
  circular: z.boolean(),
  domains: z.array(domainSchema).min(1),
  crossovers: z.array(crossoverSchema),
  colour: z.number().int().optional(),
});

// internal representation of a DNA origami design
export const designSchema = z.object({
  lattice: latticeSchema,
  helices: z.array(helixSchema).min(1),
  strands: z.array(strandSchema),
  insertions: z.array(insertionSchema),
  deletions: z.array(baseRefSchema),
  scaffoldSequences: z.record(z.string(), scaffoldSequenceSchema).optional(),
});
