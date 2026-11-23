import {
  createProjectStore,
  deleteProjectStore,
  listProjectStore,
  type ProjectStore,
} from "@/stores/persistentProjectStore";

import type { Design, CrossoverRef, Base, Lattice } from "../dna";
import { createScaffoldSeq, resolveSpacerBases } from "../dna";
import { parseCadnano, parseProject, readJSON } from "../fileFormats";
import { convertCadnano } from "../fileFormats/convertCadnano";

export type Project = {
  name: string;
  design: Design;
};

export type ProjectListEntry = {
  projectId: string;
  projectName: string;
  savedEditTimestamp: Date;
};

// list all projects, sorted by last edit timestamp
export async function getProjectList(): Promise<ProjectListEntry[]> {
  const records = await listProjectStore();
  return records.map(({ id, name, savedEditTimestamp }) => ({
    projectId: id,
    projectName: name,
    savedEditTimestamp,
  }));
}

// permanently deletes project
export function deleteProject(projectId: string): Promise<void> {
  return deleteProjectStore(projectId);
}

export async function importProjectFile(text: string): Promise<Project> {
  const projectFile = parseProject(text);
  return {
    name: projectFile.name,
    design: projectFile.design,
  };
}

export async function importProjectFromCadnano(
  text: string,
  fileName?: string,
  chosen?: Lattice,
): Promise<Project> {
  const cadnano = parseCadnano(text, fileName);
  const design = convertCadnano(cadnano, chosen);
  return {
    name: cadnano.name,
    design: design,
  };
}

export async function importProject(
  text: string,
  fileName?: string,
  chosen?: Lattice,
): Promise<string> {
  const data = readJSON(text);

  const project =
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    data.type === "dna-origami-project"
      ? await importProjectFile(text)
      : await importProjectFromCadnano(text, fileName, chosen);

  // rename the project if another one exists with the same name.
  // note that we don't guarantee uniqueness of names in general, we
  // just do this here to be helpful
  const existingProjects = await getProjectList();
  for (
    let i = 0;
    i < existingProjects.length &&
    existingProjects.some(({ projectName }) => projectName === project.name);
    i++
  ) {
    project.name = project.name.replace(/(?:\((\d+)\)$)|$/, (_: string, n?: string) => {
      if (n) {
        return `(${parseInt(n) + 1})`;
      }
      return " (1)";
    });
  }

  const projectId = await createProjectStore(project);
  return projectId;
}

export function setProjectName(store: ProjectStore, name: string) {
  store.update((project) => {
    project.name = name;
  }, "rename project");
}

// spacer is either the bases to insert, or a count to fill with each strand's default base
// (N on scaffold crossovers, T on staple crossovers)
export function setCrossoverSpacers(
  store: ProjectStore,
  refs: CrossoverRef[],
  spacer: Base[] | number,
) {
  store.update(
    (project) => {
      // build lookup maps once instead of searching for each crossover.
      const strandsById = new Map(
        project.design.strands.map((strand) => [strand.id, strand] as const),
      );

      const crossoversByStrandId = new Map(
        project.design.strands.map(
          (strand) =>
            [
              strand.id,
              new Map(
                strand.crossovers.map((crossover) => [crossover.crossoverId, crossover] as const),
              ),
            ] as const,
        ),
      );

      for (const { strandId, crossoverId } of refs) {
        const strand = strandsById.get(strandId);
        const crossover = crossoversByStrandId.get(strandId)?.get(crossoverId);

        if (strand === undefined || crossover === undefined) {
          throw new Error(`Crossover ${crossoverId} on strand ${strandId} not found`);
        }

        crossover.spacer = resolveSpacerBases(strand.type, spacer);
      }
    },
    `update ${refs.length} spacer${refs.length === 1 ? "" : "s"}`,
  );
}

export function setScaffoldSequence(
  store: ProjectStore,
  scaffoldId: number,
  sequence: string,
  startingPoint: number,
) {
  store.update((project) => {
    const scaffoldSequence = createScaffoldSeq(sequence, startingPoint, project.design, scaffoldId);
    // first sequence for this design, if it object undefined, set to {}
    project.design.scaffoldSequences ??= {};
    project.design.scaffoldSequences[scaffoldId] = scaffoldSequence;
  }, "set scaffold sequence");
}
