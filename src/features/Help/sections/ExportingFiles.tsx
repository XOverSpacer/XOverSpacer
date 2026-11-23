import exampleCsv from "/examples/Square-4helix-Simple.csv?raw";
import { Code, List, Table, Text } from "@mantine/core";

import { type ExportType } from "../../Workspace/TopBar/ExportMenu";
import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { SubHeading } from "../shared";

const EXAMPLE_PROJECT = "Example project";

// what each menu item downloads, named the way the top bar names them
const EXPORTS: { type: ExportType; name: string; files: string[]; use: string }[] = [
  {
    type: "csv",
    name: "CSV (.csv)",
    files: [".csv"],
    use: "Lists staple sequences so you can order the staples.",
  },
  {
    type: "oxdna",
    name: "oxDNA (.top + .dat)",
    files: [".top", ".dat"],
    use: ".top and .dat file formats for simulating in oxDNA.",
  },
  {
    type: "oxview",
    name: "oxView (.oxview)",
    files: [".oxview"],
    use: "Oxview file format for simulating in oxDNA.",
  },
  {
    type: "project",
    name: "Project backup (.json)",
    files: [".json"],
    use: "Store a backup copy of the design that can be loaded in the same browser or on another device.",
  },
];

const CSV_COLUMNS = [
  { column: "Start", meaning: "Helix and base where the staple's 5' end sits, e.g. 3[0]." },
  { column: "End", meaning: "Helix and base where its 3' end sits." },
  {
    column: "Sequence",
    meaning: "The sequence of bases in the staple. It is ordered from the 5' to 3' end.",
  },
  { column: "Length", meaning: "Number of bases in the sequence." },
  { column: "Color", meaning: "The staple's colour from caDNAno, as a hex code." },
];

const PREVIEW_ROWS = 4;

const [, ...csvLines] = exampleCsv.trim().split(/\r?\n/);
const EXAMPLE_CSV = {
  rows: csvLines.slice(0, PREVIEW_ROWS).map((line) => line.split(",")),
  total: csvLines.length,
};

export function ExportingFiles() {
  return (
    <>
      <Text>
        Click <b>Export</b> in the top bar and choose a format. The file is named after the project,
        so a project called <Code>{EXAMPLE_PROJECT}</Code> exports as{" "}
        <Code>{EXAMPLE_PROJECT}.csv</Code>.
      </Text>

      <Table withTableBorder withColumnBorders verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Menu item</Table.Th>
            <Table.Th>Use case</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {EXPORTS.map((item) => (
            <Table.Tr key={item.type}>
              <Table.Td className="whitespace-nowrap">{item.name}</Table.Td>
              <Table.Td>{item.use}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <List listStyleType="disc" spacing={4}>
        <List.Item>
          The exported oxDNA and oxView files keep the staple colours from caDNAno. Scaffolds are
          blue.
        </List.Item>
        <List.Item>
          Staple bases left without scaffold to pair with show as <Code>?</Code> in the CSV and
          become <Code>T</Code> in oxDNA and oxView files. See{" "}
          <HelpLink to={HELP.sequence}>Assigning a scaffold sequence</HelpLink>.
        </List.Item>
        <List.Item>
          CSV, oxDNA and oxView exports need every scaffold to have a sequence (
          <HelpLink to={HELP.sequence}>Assign a sequence</HelpLink>). Project backups can be
          exported at any time.
        </List.Item>
      </List>

      <SubHeading id={HELP.exportCsv}>Staple CSV</SubHeading>
      <Table withTableBorder withColumnBorders verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Column</Table.Th>
            <Table.Th>Contains</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {CSV_COLUMNS.map(({ column, meaning }) => (
            <Table.Tr key={column}>
              <Table.Td>
                <Code>{column}</Code>
              </Table.Td>
              <Table.Td>{meaning}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {EXAMPLE_CSV !== null && (
        <>
          <Text>
            The first rows of the CSV for the{" "}
            <HelpLink to={HELP.examples}>square example design</HelpLink> with <Code>m13mp18</Code>{" "}
            assigned:
          </Text>
          <Table.ScrollContainer minWidth={560}>
            <Table withTableBorder verticalSpacing={4} ff="monospace" fz="xs">
              <Table.Thead>
                <Table.Tr>
                  {CSV_COLUMNS.map(({ column }) => (
                    <Table.Th key={column}>{column}</Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {EXAMPLE_CSV.rows.map((row) => (
                  <Table.Tr key={row.join(",")}>
                    {CSV_COLUMNS.map(({ column }, i) => (
                      <Table.Td
                        key={column}
                        className={column === "Sequence" ? "break-all" : "whitespace-nowrap"}
                      >
                        {row[i]}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </>
      )}
    </>
  );
}
