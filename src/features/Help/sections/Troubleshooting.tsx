import { Table, Text } from "@mantine/core";
import { Fragment, type ReactNode } from "react";

import { HelpLink } from "../HelpLink";
import { HELP, type HelpSectionId } from "../sectionIds";

interface Problem {
  symptom: ReactNode;
  fix: ReactNode;
  link: { to: HelpSectionId; label: string };
}

const PROBLEMS: { group: string; rows: Problem[] }[] = [
  {
    group: "Importing",
    rows: [
      {
        symptom: <>"Import Failed"</>,
        fix: "Check the message against the list of import errors.",
        link: { to: HELP.import_errors, label: "Import errors" },
      },
      {
        symptom: <>A "Select Lattice Type" dialog</>,
        fix: "The file can be interpreted as either lattice geometry. Pick the one you intend it to be.",
        link: { to: HELP.import, label: "Importing a design" },
      },
    ],
  },
  {
    group: "Workspace",
    rows: [
      {
        symptom: "No slices in the 3D view",
        fix: "Show Scaffolds or Staples in 3D Layers, and tick an orientation under X-over Slices.",
        link: { to: HELP.selecting3d, label: "Selecting slices" },
      },
      {
        symptom: "The 2D view is empty",
        fix: "Select one or more slices in the 3D view first.",
        link: { to: HELP.selecting3d, label: "Selecting slices" },
      },
      {
        symptom: <>"Edit spacers" is greyed out</>,
        fix: "Select at least one crossover in the 2D view.",
        link: { to: HELP.selecting2d, label: "Selecting crossovers" },
      },
    ],
  },
  {
    group: "Sequence and export",
    rows: [
      {
        symptom: "An error when clicking Assign",
        fix: "The sequence is usually too short, or the starting point is past its end.",
        link: { to: HELP.sequence, label: "Assigning a scaffold sequence" },
      },
      {
        symptom: <>"Export Failed"</>,
        fix: "Assign a sequence to every scaffold first. Project backups export without one.",
        link: { to: HELP.sequence, label: "Assigning a scaffold sequence" },
      },
      {
        symptom: "? bases in the CSV",
        fix: "Those staple bases have no scaffold to pair with. Use a longer scaffold sequence, or alternatively ? bases default to T bases.",
        link: { to: HELP.sequence, label: "Assigning a scaffold sequence" },
      },
      {
        symptom: "Only one oxDNA file downloaded",
        fix: "oxDNA downloads two files at once. Allow multiple downloads in your browser.",
        link: { to: HELP.export, label: "Exporting files" },
      },
    ],
  },
  {
    group: "Projects",
    rows: [
      {
        symptom: <>"Failed to save!"</>,
        fix: "The browser could not store your change. Export a project backup now.",
        link: { to: HELP.saving, label: "Saving" },
      },
      {
        symptom: <>"Failed to Open Project"</>,
        fix: "The project was deleted, or this site's data was cleared. Import it again from a backup.",
        link: { to: HELP.projects, label: "Project management" },
      },
      {
        symptom: "Projects missing in another browser or device",
        fix: "Projects are only stored in the browser they were made in. Move them with a backup.",
        link: { to: HELP.saving, label: "Saving" },
      },
    ],
  },
];

export function Troubleshooting() {
  return (
    <>
      <Text>Some common issues that pop up!</Text>
      <Table withTableBorder verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Common issues!</Table.Th>
            <Table.Th>Likely Fixes</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {PROBLEMS.map(({ group, rows }) => (
            <Fragment key={group}>
              <Table.Tr>
                <Table.Th colSpan={2} bg="var(--mantine-color-gray-0)">
                  {group}
                </Table.Th>
              </Table.Tr>
              {rows.map(({ symptom, fix, link }, i) => (
                // oxlint-disable-next-line react/no-array-index-key -- static list, never reordered
                <Table.Tr key={`${group}:${i}`}>
                  <Table.Td>{symptom}</Table.Td>
                  <Table.Td>
                    {fix} See <HelpLink to={link.to}>{link.label}</HelpLink>.
                  </Table.Td>
                </Table.Tr>
              ))}
            </Fragment>
          ))}
        </Table.Tbody>
      </Table>
    </>
  );
}
