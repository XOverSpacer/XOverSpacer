import type { Base, BaseRef } from "../design";

// represents one nucleotide position along the scaffold route
export interface StrandRoutePosition extends BaseRef {
  // 0 means the normal nucleotide at this helix position
  // 1, 2, ... means the 1st, 2nd,... inserted nucleotide at the same position (in the multi in insertions[] section)
  insertionOffset: number;
}

// represents an assigned nucleotide at on scaffold route position
export interface AssignedScaffoldBase extends StrandRoutePosition {
  type: "scaffold";
  base: Base;
}

// represents an assigned nucleotide at on staple route position
export interface AssignedStapleBase extends StrandRoutePosition {
  type: "paired";
  base: Base | null;
}

// represents a spacer nucleotide at a crossover
export interface AssignedSpacerBase {
  type: "spacer";
  base: Base;
  crossoverId: number;
  spacerIndex: number;
  // true when thi has a placeholder scaffold value
  fromScaffold: boolean;
}

// complete scaffold can contian normal scaffold bases + spacer
export type AssignedScaffoldNuc = AssignedScaffoldBase | AssignedSpacerBase;

// one nucleotide in the final staple sequence
export type AssignedStapleNuc = AssignedStapleBase | AssignedSpacerBase;

// represents ons assigned scaffold strand
export interface AssignedScaffoldStrand {
  strandId: number;
  // 5' to 3' -- can stop early when N spacers use up the sequence
  bases: AssignedScaffoldNuc[];
  // routed positions at the 3' end the scaffold no longer reaches, 5' to 3'
  unassigned: StrandRoutePosition[];
  // true when the sequence ran out, so the strand ends before its route (or last spacer) does
  truncated: boolean;
}

// represents one assigned staple strand
export interface AssignedStapleStrand {
  strandId: number;
  bases: AssignedStapleNuc[];
}

// contain all scaffold and staple sequence assignments
export interface AssignedSequence {
  scaffoldStrands: AssignedScaffoldStrand[];
  stapleStrands: AssignedStapleStrand[];
}
