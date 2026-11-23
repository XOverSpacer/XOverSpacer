import {
  Box,
  Code,
  Flex,
  Group,
  List,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useState, type ReactNode } from "react";

import type { PersistenceState } from "@/stores/persistentProjectStore";

import { ProjectCard } from "../../Project/ProjectCard";
import { SaveStatus } from "../../Workspace/TopBar/TopBar";
import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { SubHeading } from "../shared";

// a fixed date so the mockup card does not say "just now" forever
const EXAMPLE_LAST_EDITED = new Date("2025-11-19T09:30:00");
const EXAMPLE_NAME = "Example project";

export function ProjectManagement() {
  return (
    <>
      <Text>
        All projects you import and work on are listed on the <b>Home</b> page. Please see below for
        an example project tile. Clicking on a project tile will open the project in the{" "}
        <b>Workspace</b> tab. There is also an option to delete projects using the trash icon.
      </Text>

      {/* project card mockup */}
      <Flex justify="center">
        <Box
          maw={280}
          className="[&_a]:pointer-events-none"
          onClickCapture={(e) => {
            if (e.target instanceof Element && e.target.closest("a")) e.preventDefault();
          }}
        >
          <ProjectCard
            id="example"
            name={EXAMPLE_NAME}
            lastEdited={EXAMPLE_LAST_EDITED}
            onDelete={() => {}}
          />
        </Box>
      </Flex>

      {/* more yap */}
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          Once a project is open, a <b>Workspace</b> tab appears in the navigation bar so you can
          switch between it and the other pages. <b>Workspace</b> only tracks <b>one</b> project at
          a time, so opening another project will replace the currently open project.
        </List.Item>
        <List.Item>
          To rename a project, edit the name in the box at the middle of the navbar in the Workspace
          tab. The new name is applied when you click away from the box.
        </List.Item>
        <List.Item>
          Importing a design with the same name as an existing project adds a suffix to the new one,
          such as <Code className="whitespace-nowrap">Design (1)</Code>.
        </List.Item>
      </List>

      <SubHeading id={HELP.saving}>Saving</SubHeading>
      <Text>Changes are saved automatically and the top bar shows the save state.</Text>

      <SaveStatusDemo />

      <Text>
        If you close the tab while a change is not yet saved, the browser warns you first.
      </Text>

      <Text>
        Projects are only stored in your browser, and so are not synced across devices. Clearing the
        site data for this app will remove all saved projects.
      </Text>

      <Text>
        To keep a copy outside the app, or to move a design to another device, use the Project
        backup (.json) option in
        <b>
          <HelpLink to={HELP.export}> Export</HelpLink>
        </b>
        . To restore it, <HelpLink to={HELP.import}>import</HelpLink> the file on the Home page just
        like any other caDNAno design.
      </Text>
    </>
  );
}

const SAVE_STATES: { value: PersistenceState; label: string; meaning: ReactNode }[] = [
  {
    value: "saved",
    label: "Saved",
    meaning: "Everything is stored. The time shows when you last changed something.",
  },
  {
    value: "saving",
    label: "Saving",
    meaning: "A change is being written to the browser's storage. This normally takes a moment.",
  },
  {
    value: "failed",
    label: "Failed",
    meaning: (
      <>
        The last change could not be stored, for example because the browser ran out of storage
        space. Your work is still open, so make another edit to retry, or{" "}
        <HelpLink to={HELP.export}>export</HelpLink> a project backup to be safe.
      </>
    ),
  },
];

// mockup of the middle of the top bar
function SaveStatusDemo() {
  const [state, setState] = useState<PersistenceState>("saved");

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group gap="xs" wrap="nowrap">
          <TextInput variant="filled" w={200} value={EXAMPLE_NAME} readOnly />
          <SaveStatus state={state} lastSaved={EXAMPLE_LAST_EDITED} />
        </Group>

        <SegmentedControl
          value={state}
          onChange={(value) => {
            const entry = SAVE_STATES.find((candidate) => candidate.value === value);
            if (entry) setState(entry.value);
          }}
          data={SAVE_STATES.map(({ value, label }) => ({ value, label }))}
          w="fit-content"
        />

        <Box className="grid">
          {SAVE_STATES.map((entry) => (
            <Text
              key={entry.value}
              className={`col-start-1 row-start-1 ${entry.value === state ? "" : "invisible"}`}
              aria-hidden={entry.value !== state}
            >
              {entry.meaning}
            </Text>
          ))}
        </Box>
      </Stack>
    </Paper>
  );
}
