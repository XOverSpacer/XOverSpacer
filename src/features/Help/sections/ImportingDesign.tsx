import { List, Table, Text } from "@mantine/core";

import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps, SubHeading } from "../shared";

const CARRIED_OVER = [
  "Helix numbers, so they match the ones in caDNAno.",
  "Strand colours.",
  "Skips, which become deletions.",
  "Loops, which become insertions.",
  "Circular strands.",
  "Multiple scaffolds. Each one gets its own sequence later on.",
];

const IMPORT_ERRORS = [
  {
    message: "Please upload only one JSON file at a time",
    meaning: "More than one file was dropped. Import them one by one.",
  },
  {
    message: "Invalid file type",
    meaning: "The file does not end in .json. Export the design from caDNAno as a .json file.",
  },
  {
    message: "Invalid JSON",
    meaning:
      "The file is not valid JSON. It may be truncated, corrupted or saved in the wrong format.",
  },
  {
    message: "Invalid caDNAno file",
    meaning: "The JSON is valid but is not laid out like a caDNAno design.",
  },
  {
    message: "Helix length … is not compatible with a supported lattice",
    meaning:
      "The number of bases per helix is not one caDNAno uses for a square or honeycomb lattice.",
  },
  {
    message: "Helix … has … bases, should have …",
    meaning:
      "The helices are not all the same length. This usually means the file was hand-edited.",
  },
];

export function ImportingDesign() {
  return (
    <>
      <Text>
        The app reads design files from <b>caDNAno</b> or a
        <HelpLink to={HELP.saving}> project backup</HelpLink> (.json).
      </Text>

      <Steps>
        <List.Item>
          On the <b>Home</b> page, drop your .json file onto the <b>Import JSON</b> box, or click it
          to browse for files.
        </List.Item>
        <List.Item>The app will prompt you if it cannot determine the lattice type.</List.Item>
        <List.Item>
          The design opens in the <b>Workspace</b>. By default, the project will get its name from
          the file. See <HelpLink to={HELP.projects}>Project management</HelpLink> on how to rename
          it.
        </List.Item>
      </Steps>

      <Text>The following properties are carried over from caDNAno:</Text>
      <List listStyleType="disc" spacing={4}>
        {CARRIED_OVER.map((item) => (
          <List.Item key={item}>{item}</List.Item>
        ))}
      </List>

      <SubHeading id={HELP.import_errors}>Import errors</SubHeading>

      <Text>If an import throws an error, the following are possible reasons:</Text>

      <Table withTableBorder withColumnBorders verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Message</Table.Th>
            <Table.Th>Meaning</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {IMPORT_ERRORS.map((item) => (
            <Table.Tr key={item.message}>
              <Table.Td>{item.message}</Table.Td>
              <Table.Td>{item.meaning}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </>
  );
}
