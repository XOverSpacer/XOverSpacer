import type { ProjectFile } from "../fileFormats/parseProject";
import type { Project } from "../project";

export function buildProjectFile(project: Project): string {
  const projectFile: ProjectFile = {
    type: "dna-origami-project",
    name: project.name,
    design: project.design,
  };

  return JSON.stringify(projectFile, null, 2);
}
