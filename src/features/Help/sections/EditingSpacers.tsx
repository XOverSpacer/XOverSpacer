import { Box, Button, Code, Group, Flex, List, Paper, Stack, Text } from "@mantine/core";
import { useState, type FormEvent } from "react";

import { type Slice } from "@/backend/dna";

import {
  DisplaySelectedCrossovers,
  ScaffoldConfirmModal,
  SpacerForm,
  type PendingConfirm,
} from "../../Workspace/SelectedCrossover/SelectedCrossover";
import { defaultSpacerHint, resolveSpacer } from "../../Workspace/SelectedCrossover/spacerInput";
import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps, SubHeading } from "../shared";

// mock selection
const EXAMPLE_SLICES: Slice[] = [
  {
    index: 15,
    crossovers: [
      { strandId: 1, crossoverId: 1, orientation: "horizontal", strandType: "staple" },
      { strandId: 2, crossoverId: 2, orientation: "horizontal", strandType: "staple" },
    ],
  },
  {
    index: 16,
    crossovers: [{ strandId: 3, crossoverId: 3, orientation: "horizontal", strandType: "staple" }],
  },
];

export function EditingSpacers() {
  return (
    <>
      <Text>
        A <HelpLink to={HELP.keyTerms}>spacer</HelpLink> is extra unpaired bases inside a crossover.
        Here's how we can edit spacers in the application:
      </Text>

      <Steps>
        <List.Item>
          <HelpLink to={HELP.selecting}>Select the crossovers</HelpLink> you want to change.
        </List.Item>
        <List.Item>
          Click <b>Edit spacers</b> under the 2D view. The <b>Spacers</b> floating pane will open,
          where you can enter make edits to spacers. You can drag the window around by its title
          bar, and close it with <b>×</b> or <Code>Esc</Code>.
        </List.Item>
        <List.Item>
          Enter a <b>Spacer count</b>, or type a <b>Spacer sequence</b>.
        </List.Item>
        <List.Item>
          Click <b>Set spacers</b>.
        </List.Item>
      </Steps>

      <Text>
        The box above <b>Edit spacers</b> lists what you have selected, one line per slice:
      </Text>
      <Flex justify="center">
        <Box maw={360}>
          <DisplaySelectedCrossovers slices={EXAMPLE_SLICES} />
        </Box>
      </Flex>

      <SubHeading id={HELP.spacerInput}>Count or sequence</SubHeading>
      <Flex justify="center">
        <SpacerPaneDemo />
      </Flex>

      <List listStyleType="disc" spacing={4}>
        <List.Item>
          Filling in the <b>count section</b> alone inserts that many default bases. For{" "}
          <b>staple</b> crossovers,
          <Code>T</Code> is the default base. For <b>scaffold</b> crossovers, bases will be shifted
          down from the 3' end of the <HelpLink to={HELP.sequence}>scaffold sequence</HelpLink>.
        </List.Item>
        <List.Item>
          Filling in the <b>sequence section</b> inserts exactly those bases. Only <Code>A</Code>,{" "}
          <Code>C</Code>, <Code>G</Code> and <Code>T</Code> bases are allowed. Lower case is
          automatically turned into upper case while typing. The <b>count section</b> is disabled
          while typing in the sequence section, and reflects the number of bases in the specified
          sequence.
        </List.Item>
        <List.Item>
          A new spacer assignment <b>replaces</b> any spacer already on each selected crossover.
        </List.Item>
        <List.Item>
          Set the count to <Code>0</Code> to <b>delete all spacers</b> in a crossover.
        </List.Item>
        <List.Item>
          The largest count is <Code>9999</Code>.
        </List.Item>
      </List>

      <SubHeading id={HELP.spacerScaffold}>Scaffold crossovers</SubHeading>
      <Text>
        Scaffold crossovers are interesting because scaffolds are usually a long sequence. There are
        a few interesting cases that arise.
      </Text>

      <Flex justify="center">
        <ScaffoldDialogsDemo />
      </Flex>

      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Extend the scaffold?</b>: appears when you type a <b>sequence</b> for a scaffold
          crossover. The inserted base sequence may not match a standard or assigned scaffold, so a
          warning is given checking if you are fine with a custom scaffold sequence.
        </List.Item>
        <List.Item>
          <b>Not enough unpaired scaffold</b>: appears when a <b>count</b> would use up scaffold
          that is already paired with staples. Because setting a count draws bases from the 3' end
          of the scaffold sequence, this may leave previously paired bases to be unpaired.
        </List.Item>
      </List>
    </>
  );
}

function SpacerPaneDemo() {
  const [count, setCount] = useState<number | string>(4);
  const [sequence, setSequence] = useState("");

  const resolved = resolveSpacer(sequence, count);

  return (
    <Stack gap="xs">
      <Paper withBorder radius="md" shadow="md" maw={360}>
        <SpacerForm
          count={count}
          sequence={sequence}
          hint={defaultSpacerHint(["staple"], count)}
          resolved={resolved}
          canSubmit={resolved.ok}
          onCountChange={setCount}
          onSequenceChange={setSequence}
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
          }}
        />
      </Paper>
    </Stack>
  );
}

const EXAMPLE_CONFIRMS: { label: string; pending: PendingConfirm }[] = [
  { label: "Extend the scaffold?", pending: { kind: "extend", length: 4 } },
  { label: "Not enough unpaired scaffold", pending: { kind: "unpaired", bases: 3 } },
];

function ScaffoldDialogsDemo() {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const close = () => setPending(null);

  return (
    <>
      <Group gap="sm">
        {EXAMPLE_CONFIRMS.map(({ label, pending: example }) => (
          <Button key={label} variant="default" onClick={() => setPending(example)}>
            {label}
          </Button>
        ))}
      </Group>
      <ScaffoldConfirmModal
        pending={pending}
        onCancel={close}
        onConfirm={close}
        onConfirmAndHide={close}
      />
    </>
  );
}
