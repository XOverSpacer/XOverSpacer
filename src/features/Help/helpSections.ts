import type { ComponentType } from "react";

import { HELP, type HelpSectionId } from "./sectionIds";
import { About } from "./sections/About";
import { AssigningSequence } from "./sections/AssigningSequence";
import { EditingSpacers } from "./sections/EditingSpacers";
import { ExportingFiles } from "./sections/ExportingFiles";
import { ImportingDesign } from "./sections/ImportingDesign";
import { KeyTerms } from "./sections/KeyTerms";
import { ProjectManagement } from "./sections/ProjectManagement";
import { QuickStart } from "./sections/QuickStart";
import { Selecting } from "./sections/Selecting";
import { Shortcuts } from "./sections/Shortcuts";
import { Troubleshooting } from "./sections/Troubleshooting";
import { WorkedExamples } from "./sections/WorkedExamples";
import { Workspace } from "./sections/Workspace";

interface HelpSection {
  id: HelpSectionId;
  title: string; // what will be rendered as section titele
  Component: ComponentType;
  highlight?: boolean;
}

// help page sections
// in order that they are rendered
export const HELP_SECTIONS: HelpSection[] = [
  { id: HELP.quickStart, title: "Quick start", Component: QuickStart, highlight: true },
  { id: HELP.keyTerms, title: "Key terms", Component: KeyTerms },
  { id: HELP.import, title: "Importing a design", Component: ImportingDesign },
  { id: HELP.projects, title: "Project management", Component: ProjectManagement },
  { id: HELP.workspace, title: "Workspace", Component: Workspace },
  { id: HELP.selecting, title: "Selecting slices and crossovers", Component: Selecting },
  { id: HELP.spacers, title: "Editing spacers", Component: EditingSpacers },
  { id: HELP.sequence, title: "Assigning a scaffold sequence", Component: AssigningSequence },
  { id: HELP.export, title: "Exporting files", Component: ExportingFiles },
  { id: HELP.shortcuts, title: "Shortcuts", Component: Shortcuts },
  { id: HELP.troubleshooting, title: "Troubleshooting", Component: Troubleshooting },
  { id: HELP.examples, title: "Worked examples (videos)", Component: WorkedExamples },
  { id: HELP.about, title: "About", Component: About },
];
