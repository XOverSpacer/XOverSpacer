import { Kbd, List, Table, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps, SubHeading } from "../shared";

export function Selecting() {
  return (
    <>
      <Text>
        To select a crossover/s, we first need to select a <b>slice</b> in the 3D view. Then we can
        pick a <b>crossover</b> in the 2D view.
      </Text>

      <Steps>
        <List.Item>
          Show <b>Scaffolds</b> or <b>Staples</b> in 3D Layers, then select an orientation in X-over
          Slices. See <HelpLink to={HELP.workspace}>workspace</HelpLink>.
        </List.Item>
        <List.Item>
          In the <b>3D view</b>, click the slices you want. Their crossovers will appear in the 2D
          view.
        </List.Item>
        <List.Item>
          In the <b>2D view</b>, click the crossovers you want to change.
        </List.Item>
      </Steps>

      <SubHeading id={HELP.selecting3d}>Selecting slices</SubHeading>
      <Text>
        There are a few different ways to select slices, including support for selecting multiple
        slices at once.
      </Text>
      <ActionTable
        rows={[
          {
            action: "Click a slice",
            result:
              "Only selects that slice, clearing all other selections. Click again to unselect.",
          },
          {
            action: (
              <>
                <Kbd>Shift</Kbd> + click
              </>
            ),
            result: "Adds the slice to the selection, or removes it if it is already selected.",
          },
          {
            action: (
              <>
                <Kbd>Shift</Kbd> + drag
              </>
            ),
            result: "Draws a box and adds every slice inside it to the selection.",
          },
          {
            action: "Click empty space",
            result: "Clears the slice selection.",
          },
        ]}
      />

      <SubHeading id={HELP.selecting2d}>Selecting crossovers</SubHeading>
      <Text>Similarly, there are a few different ways to select crossovers.</Text>
      <ActionTable
        rows={[
          {
            action: "Click a crossover",
            result: "Toggles whether it is selected. Other selected crossovers stay selected.",
          },
          {
            action: (
              <>
                <Kbd>Shift</Kbd> + drag
              </>
            ),
            result:
              "Draws a box and adds every crossover whose midpoint is inside it to the selection.",
          },
          {
            action: "Select all button",
            result: "Selects every crossover visible in the 2D view.",
          },
          {
            action: "Deselect all button",
            result: "Clears the crossover selection.",
          },
        ]}
      />

      <List listStyleType="disc" spacing={4}>
        <List.Item>
          When three or more crossovers connect the same two helices, they are drawn as just two
          lines: one coloured for the longest spacer and one for the shortest. Hovering over those
          lines shows how many crossovers the group holds, and clicking selects or deselects the
          whole group.
        </List.Item>
      </List>

      <Text fw={600}>Helpful tips</Text>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          Hiding Scaffolds or Staples, or unticking an orientation, deselects any slices and
          crossovers that disappear as a result.
        </List.Item>
        <List.Item>
          Deselecting a slice also deselects any of its crossovers you had selected in the 2D view.
        </List.Item>
      </List>
    </>
  );
}

// a table of mouse action
function ActionTable({ rows }: { rows: { action: ReactNode; result: string }[] }) {
  return (
    <Table withTableBorder withColumnBorders verticalSpacing="xs">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Action</Table.Th>
          <Table.Th>Result</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.result}>
            <Table.Td className="whitespace-nowrap">{row.action}</Table.Td>
            <Table.Td>{row.result}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
