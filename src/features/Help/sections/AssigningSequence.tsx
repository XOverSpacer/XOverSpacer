import { Alert, Anchor, Code, Flex, List, Table, Text } from "@mantine/core";
import { Download } from "lucide-react";

import { parseSequence } from "@/backend/dna";
import { PREDEFINED_SEQUENCE } from "@/backend/dna/sequence/predefined";

import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps, SubHeading } from "../shared";

// maps predefined sequences to their download
const PREDEFINED = Object.entries(PREDEFINED_SEQUENCE).map(([name, sequence]) => ({
  name,
  length: parseSequence(sequence).length,
  href: `data:text/plain;charset=utf-8,${encodeURIComponent(sequence)}`,
}));

const SEQUENCE_ERRORS = [
  {
    message: "DNA sequence cannot be empty",
    meaning: "Custom sequence input is chosen, but nothing has been inputted.",
  },
  {
    message: "Invalid DNA base: X",
    meaning:
      "The custom sequence contains something other than A, C, G or T. Spaces, new lines and lower case letters are fine and ignored.",
  },
  {
    message: "Starting point is outside the sequence",
    meaning: "The starting point is greater than the length of the sequence.",
  },
  {
    message: "Scaffold sequence is too short: requires … bases",
    meaning: "The sequence cannot cover the scaffold's route. Use a longer scaffold sequence.",
  },
  {
    message: "Not enough unpaired scaffold (yellow warning)",
    meaning: (
      <>
        The sequence covers the route, but not the extra bases consumed by spacers on scaffold
        crossovers. Click <b>Assign anyway</b> to cut the scaffold short at its 3' end, leaving some
        staple bases unpaired. Alternatively, use a longer sequence or fewer scaffold spacers.
      </>
    ),
  },
];

export function AssigningSequence() {
  return (
    <>
      <Text>
        Every scaffold needs a sequence before you can <HelpLink to={HELP.export}>export</HelpLink>.
        The application reverse engineers the staple sequences accordingly from that. Here are the
        steps to assigning a scaffold sequence.
      </Text>

      <Steps>
        <List.Item>
          Click <b>Sequence</b> in the top bar.
        </List.Item>
        <List.Item>
          If your design has more than one scaffold, choose one in <b>Scaffold strand</b>. The steps
          should be repeated for each scaffold if there are multiple.
        </List.Item>
        <List.Item>
          Choose a <b>Sequence source</b>: <b>Predefined</b> to pick a scaffold from the list below,
          or <b>Custom</b> to paste your own.
        </List.Item>
        <List.Item>
          Set the <b>Starting point</b>, or leave it at <Code>0</Code>.
        </List.Item>
        <List.Item>
          Click <b>Assign</b>.
        </List.Item>
      </Steps>

      <Text>The predefined scaffolds options are:</Text>
      <Flex justify="center">
        <Table withTableBorder withColumnBorders verticalSpacing="xs" w="auto">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Length (nt)</Table.Th>
              <Table.Th>Sequence</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {PREDEFINED.map(({ name, length, href }) => (
              <Table.Tr key={name}>
                <Table.Td>
                  <Code>{name}</Code>
                </Table.Td>
                <Table.Td className="text-right tabular-nums">{length.toLocaleString()}</Table.Td>
                <Table.Td>
                  <Anchor
                    href={href}
                    ta="center"
                    download={`${name}.txt`}
                    aria-label={`Download ${name} sequence`}
                    className="inline-flex items-center gap-1"
                  >
                    <Download size={14} /> {name}.txt
                  </Anchor>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Flex>

      <List listStyleType="disc" spacing={4}>
        <List.Item>
          With more than one scaffold, the <b>Scaffold strand</b> list shows how much each one
          needs, for example{" "}
          <Code>Scaffold 0: starts at 3[0], requires 7249 nt to assign (+12 nt for spacers)</Code>.
        </List.Item>
        <List.Item>
          The <b>Starting point</b> is the base in the sequence that we start reading from, where{" "}
          <Code>0</Code> is the first base. Reading wraps around to the start of the sequence if we
          exceed the number of bases in the sequence. For example, with the sequence{" "}
          <Code>ACGTTG</Code> and a starting point of <Code>4</Code>, a 4-base scaffold reads{" "}
          <Code>TGAC</Code> from 5' to 3'.
        </List.Item>
        <List.Item>Assigning again replaces the scaffold's sequence.</List.Item>
      </List>

      <SubHeading id={HELP.sequenceErrors}>Sequence warnings and errors</SubHeading>
      <Text>
        These errors/warnings may appear in the <b>Assign Scaffold Sequence</b> dialogue when you
        click <b>Assign</b>.
      </Text>
      <Table withTableBorder withColumnBorders verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Message</Table.Th>
            <Table.Th>Meaning</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {SEQUENCE_ERRORS.map((item) => (
            <Table.Tr key={item.message}>
              <Table.Td>{item.message}</Table.Td>
              <Table.Td>{item.meaning}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <Alert variant="light" title="Note">
        Staple bases left without scaffold have nothing to pair with. They show as <Code>?</Code> in
        the CSV and become <Code>T</Code> in oxDNA and oxView files.
      </Alert>
    </>
  );
}
