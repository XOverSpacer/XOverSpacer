import { z } from "zod";

import { countScaffoldFill, type Design } from "../dna";
import { designSchema } from "../dna/schema";
import { ImportError, readJSON } from "./parseCadnano";

const projectFileSchema = z.object({
  type: z.literal("dna-origami-project"),
  name: z.string(),
  design: designSchema,
});

export type ProjectFile = z.infer<typeof projectFileSchema>;

// check if the helixId, strandId crossoverId be unique
function checkUniqueId(design: Design): void {
  const helixIds = new Set<number>();

  for (const helix of design.helices) {
    if (helixIds.has(helix.id)) {
      throw new ImportError(`Duplicate helix ID ${helix.id}`);
    }

    helixIds.add(helix.id);
  }

  const strandIds = new Set<number>();
  const crossoverIds = new Set<number>();
  for (const strand of design.strands) {
    if (strandIds.has(strand.id)) {
      throw new ImportError(`Duplicate strand ID ${strand.id}`);
    }

    strandIds.add(strand.id);
    for (const crossover of strand.crossovers) {
      if (crossoverIds.has(crossover.crossoverId)) {
        throw new ImportError(`Duplicate crossover ID ${crossover.crossoverId}`);
      }

      crossoverIds.add(crossover.crossoverId);
    }
  }
}

// check if refers to real domain/insertion/deletion
function checkReferences(design: Design): void {
  const helices = new Map(design.helices.map((helix) => [helix.id, helix]));

  for (const strand of design.strands) {
    for (const domain of strand.domains) {
      const helix = helices.get(domain.helixId);

      if (helix === undefined) {
        throw new ImportError(
          `Strand ${strand.id} references non-existent helix ${domain.helixId}`,
        );
      }

      if (domain.start > domain.end) {
        throw new ImportError(`Invalid domain on strand ${strand.id}: start is greater than end`);
      }

      if (domain.end >= helix.numPositions) {
        throw new ImportError(`Domain on strand ${strand.id} is outside helix ${helix.id}`);
      }
    }

    const maxDomainIndex = strand.circular ? strand.domains.length - 1 : strand.domains.length - 2;
    for (const crossover of strand.crossovers) {
      if (crossover.afterDomainIndex > maxDomainIndex) {
        throw new ImportError(`Crossover ${crossover.crossoverId} has invalid domain index`);
      }

      // enforce N-base can only be in scaffold spacer section
      if (strand.type !== "scaffold" && countScaffoldFill(crossover.spacer) > 0) {
        throw new ImportError(
          `Crossover ${crossover.crossoverId} on staple strand ${strand.id} has an N spacer base`,
        );
      }
    }
  }

  for (const insertion of design.insertions) {
    const helix = helices.get(insertion.helixId);

    if (helix === undefined || insertion.index >= helix.numPositions) {
      throw new ImportError(
        `Invalid insertion at helix ${insertion.helixId}, base ${insertion.index}`,
      );
    }
  }

  for (const deletion of design.deletions) {
    const helix = helices.get(deletion.helixId);

    if (helix === undefined || deletion.index >= helix.numPositions) {
      throw new ImportError(
        `Invalid deletion at helix ${deletion.helixId}, base ${deletion.index}`,
      );
    }
  }

  checkInsertionsAndDeletionsDistinct(design);
}

// look up key for one base on a helix
function baseKey(ref: { helixId: number; index: number }): string {
  return `${ref.helixId}:${ref.index}`;
}

// each base can have at most one insertion or one deletion, never both
function checkInsertionsAndDeletionsDistinct(design: Design): void {
  const inserted = new Set<string>();
  for (const insertion of design.insertions) {
    if (inserted.has(baseKey(insertion))) {
      throw new ImportError(
        `Duplicate insertion at helix ${insertion.helixId}, base ${insertion.index}`,
      );
    }
    inserted.add(baseKey(insertion));
  }

  const deleted = new Set<string>();
  for (const deletion of design.deletions) {
    if (deleted.has(baseKey(deletion))) {
      throw new ImportError(
        `Duplicate deletion at helix ${deletion.helixId}, base ${deletion.index}`,
      );
    }
    if (inserted.has(baseKey(deletion))) {
      throw new ImportError(
        `Insertion and deletion at the same base: helix ${deletion.helixId}, base ${deletion.index}`,
      );
    }
    deleted.add(baseKey(deletion));
  }
}

// check scaffold sequence refer to valid scaffold strands
function checkScaffoldSequences(design: Design): void {
  if (design.scaffoldSequences === undefined) {
    return;
  }

  const scaffolds = new Set(
    design.strands.filter((strand) => strand.type === "scaffold").map((strand) => strand.id),
  );

  for (const [id, scaffoldSequence] of Object.entries(design.scaffoldSequences)) {
    // keys must be plain digits with no leading zeros or other formats like "", " ", "1e0" and "01"
    if (!/^(0|[1-9]\d*)$/.test(id)) {
      throw new ImportError(`Invalid scaffold Id ${id}`);
    }
    const scaffoldId = Number(id);

    if (!scaffolds.has(scaffoldId)) {
      throw new ImportError(`Scaffold sequence references non-existent scaffold ${scaffoldId}`);
    }

    if (scaffoldSequence.startingPoint >= scaffoldSequence.sequence.length) {
      throw new ImportError(`Invalid starting point for scaffold ${scaffoldId}`);
    }
  }
}

// parse the project json with validation tests
export function parseProject(text: string): ProjectFile {
  const data = readJSON(text);
  const result = projectFileSchema.safeParse(data);

  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ImportError(`Invalid project file: ${issue.message}`);
  }

  const projectFile = result.data;

  checkUniqueId(projectFile.design);
  checkReferences(projectFile.design);
  checkScaffoldSequences(projectFile.design);

  return projectFile;
}
