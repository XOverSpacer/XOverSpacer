import { z } from "zod";

import type { CadnanoFile, CadnanoLink, CadnanoVstrand } from "./types";

/**
 * Error thrown when cannot import a caDNAno JSON file
 */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

/**
 * Parses a JSON file
 *
 * This only check if the input is in valid JSON syntax or not
 * This doesn't validate if the data follows caDNAno format
 *
 * @throws ImportError if the input is not valid JSON
 * @param text
 * @returns
 */
export function readJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ImportError("Invalid JSON");
  }
}

// cadnanoLink - 4 integers
const cadnanoLinkSchema = z.tuple([
  z.number().int(),
  z.number().int(),
  z.number().int(),
  z.number().int(),
]);

// cadnanoColour - [baseIndex, colour]
const cadnanoColourSchema = z.tuple([z.number().int(), z.number().int()]);

// cadnanoVstrand (optional lists defaulted to empty )
const cadnanoVstrandSchema = z.object({
  row: z.number().int(),
  col: z.number().int(),
  num: z.number().int(),
  scaf: z.array(cadnanoLinkSchema),
  stap: z.array(cadnanoLinkSchema),

  // loop values represent insertion counts and cannot be negative
  loop: z.array(z.number().int().nonnegative()).optional(),

  // skip values can only be 0 (no deletion) or -1 (deletion)
  skip: z.array(z.union([z.literal(0), z.literal(-1)])).optional(),

  scafLoop: z.array(z.unknown()).default([]),
  stapLoop: z.array(z.unknown()).default([]),
  stap_colors: z.array(cadnanoColourSchema).default([]),
  scaf_colors: z.array(cadnanoColourSchema).default([]),
});

// cadnanoFile - name (the name inside the JSON) is optional, require at least one helix
const cadnanoFileSchema = z.object({
  name: z.string().optional(),
  vstrands: z.array(cadnanoVstrandSchema).min(1, "The caDNAno file contains no helices"),
});

/**
 * Checks shapes and types
 * - every field has correct type
 * - in each helix, stap, loop and skip are the same length as scaf
 * @throws ImportError
 * @param data
 * @return design name (optional) and helices
 */
export function validateShape(data: unknown): { name?: string; vstrands: CadnanoVstrand[] } {
  const result = cadnanoFileSchema.safeParse(data);

  if (!result.success) {
    const issue = result.error.issues[0];
    let where = "";
    for (const part of issue.path) {
      if (typeof part === "number") {
        where += `[${part}]`;
      } else if (where === "") {
        where += String(part);
      } else {
        where += `.${String(part)}`;
      }
    }

    const location = where ? ` at ${where}` : "";
    throw new ImportError(`Invalid caDNAno file${location}: ${issue.message}`);
  }

  const vstrands: CadnanoVstrand[] = [];

  result.data.vstrands.forEach((v, i) => {
    const where = `vstrands[${i}]`;
    const numBases = v.scaf.length;

    if (v.stap.length !== numBases) {
      throw new ImportError(`Invalid file at ${where}: scaf and stap have different lengths`);
    }

    if (v.loop && v.loop.length !== numBases) {
      throw new ImportError(`Invalid file at ${where}: loop should have ${numBases} entries`);
    }

    if (v.skip && v.skip.length !== numBases) {
      throw new ImportError(`Invalid file at ${where}: skip should have ${numBases} entries`);
    }

    // a base can't be both skipped and have bases inserted after it
    const both = v.loop?.findIndex((count, j) => count > 0 && v.skip?.[j] === -1) ?? -1;
    if (both !== -1) {
      throw new ImportError(`Invalid file at ${where}: base ${both} has both a loop and a skip`);
    }

    const { scaf_colors, stap_colors, ...rest } = v;
    vstrands.push({
      ...rest,
      loop: v.loop ?? Array.from({ length: numBases }, () => 0),
      skip: v.skip ?? Array.from({ length: numBases }, () => 0),
      scaf_colors: scaf_colors,
      stap_colors: stap_colors,
    });
  });

  return { name: result.data.name, vstrands };
}

/**
 * Validate semantic rules that apply across a parsed caDNAno design
 *
 * this checks the rules that arn't covered by zod shape validation
 * and support lattic dimensions.
 *
 * @throws ImportError
 * @param vstrands
 */
export function checkDesign(vstrands: CadnanoVstrand[]): void {
  const numBases = vstrands[0].scaf.length;
  const helixIds = new Set<number>();

  for (const v of vstrands) {
    if (helixIds.has(v.num)) {
      throw new ImportError(`Duplicate helix ID ${v.num}`);
    }
    helixIds.add(v.num);

    // all helices must have the same number of bases
    if (v.scaf.length !== numBases) {
      throw new ImportError(`Helix ${v.num} has ${v.scaf.length} bases, should have ${numBases}`);
    }

    // colour entries must refer to a base that exists on this helix
    for (const [baseIndex] of [...v.scaf_colors, ...v.stap_colors]) {
      if (baseIndex < 0 || baseIndex >= numBases) {
        throw new ImportError(`Invalid colour base index ${baseIndex}, at helix ${v.num}`);
      }
    }
  }

  // check if it is square or honeycomb
  if (numBases % 32 !== 0 && numBases % 21 !== 0) {
    throw new ImportError(`Invalid helix length ${numBases} - cannot determine lattice shape`);
  }
}

/**
 * Validate scaffold and staple links between bases
 *
 * @throws ImportError
 * @param vstrands
 */
export function checkLinks(vstrands: CadnanoVstrand[]): void {
  const helices = new Map<number, CadnanoVstrand>();
  for (const v of vstrands) {
    helices.set(v.num, v);
  }

  for (const v of vstrands) {
    for (const kind of ["scaf", "stap"] as const) {
      for (let b = 0; b < v[kind].length; b++) {
        const [prevHelix, prevBase, nextHelix, nextBase]: CadnanoLink = v[kind][b];

        // -1
        if ((prevHelix === -1) !== (prevBase === -1) || (nextHelix === -1) !== (nextBase === -1)) {
          throw new ImportError(
            `${kind} at helix ${v.num}, base ${b}: helix and base must both be -1 or both be set`,
          );
        }

        // 3' side - the next base must point back to this one
        if (nextHelix !== -1) {
          const next = helices.get(nextHelix)?.[kind][nextBase];
          if (next === undefined || next[0] !== v.num || next[1] !== b) {
            throw new ImportError(
              `${kind} at helix ${v.num}, base ${b} links to helix ${nextHelix}, base ${nextBase}, which does not link back`,
            );
          }
        }

        // 5' side - the previous base must point forward to this one
        if (prevHelix !== -1) {
          const prev = helices.get(prevHelix)?.[kind][prevBase];
          if (prev === undefined || prev[2] !== v.num || prev[3] !== b) {
            throw new ImportError(
              `${kind} at helix ${v.num}, base ${b} links from helix ${prevHelix}, base ${prevBase}, which does not link forward`,
            );
          }
        }
      }
    }
  }
}

export function parseCadnano(text: string, fileName = "design"): CadnanoFile {
  const data = readJSON(text);
  const { name, vstrands } = validateShape(data);
  checkDesign(vstrands);
  checkLinks(vstrands);

  const designName = (name ?? fileName).replace(/\.json$/i, "");
  return { name: designName, vstrands };
}
