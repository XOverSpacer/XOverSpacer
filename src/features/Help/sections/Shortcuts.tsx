import { Kbd, Table, Text } from "@mantine/core";
import { Fragment, type ReactNode } from "react";

// the set of keys/mice actions in keyboard shortcut
type Combo = string[];

interface Shortcut {
  combos: Combo[]; // alternate shortcuts
  action: string;
}

const SHORTCUTS: { where: string; rows: Shortcut[] }[] = [
  {
    where: "Workspace (when not typing in a box)",
    rows: [
      { combos: [["Ctrl", "Z"]], action: "Undo" },
      {
        combos: [
          ["Ctrl", "Y"],
          ["Ctrl", "Shift", "Z"],
        ],
        action: "Redo",
      },
      { combos: [["Shift", "F"]], action: "Toggle 3D full screen" },
      { combos: [["Esc"]], action: "Exit full screen" },
    ],
  },
  {
    where: "3D view",
    rows: [
      { combos: [["F"], ["Home"]], action: "Fit the design to the view (click the 3D view first)" },
      { combos: [["Left-drag"]], action: "Rotate" },
      { combos: [["Right-drag"]], action: "Pan" },
      { combos: [["Scroll"]], action: "Zoom" },
      { combos: [["Click"]], action: "Select one slice, or clear the selection on empty space" },
      { combos: [["Shift", "Click"]], action: "Add or remove a slice" },
      { combos: [["Shift", "Drag"]], action: "Box select slices" },
    ],
  },
  {
    where: "2D view",
    rows: [
      { combos: [["Drag"]], action: "Pan" },
      { combos: [["Scroll"]], action: "Zoom" },
      { combos: [["Click"]], action: "Select or deselect a crossover" },
      { combos: [["Shift", "Drag"]], action: "Box select crossovers" },
    ],
  },
  {
    where: "Spacers pane",
    rows: [{ combos: [["Esc"]], action: "Close the pane" }],
  },
];

function joined(items: ReactNode[], separator: string) {
  return items.map((item, i) => (
    // oxlint-disable-next-line react/no-array-index-key -- static list
    <Fragment key={i}>
      {i > 0 && separator}
      {item}
    </Fragment>
  ));
}

function Keys({ combos }: { combos: Combo[] }) {
  return joined(
    combos.map((combo) =>
      joined(
        combo.map((key) => <Kbd key={key}>{key}</Kbd>),
        " + ",
      ),
    ),
    " or ",
  );
}

export function Shortcuts() {
  return (
    <>
      <Text>
        For Mac users, please use <Kbd>⌘</Kbd> instead of <Kbd>Ctrl</Kbd>.
      </Text>

      <Table withTableBorder verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Shortcut</Table.Th>
            <Table.Th>Action</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {SHORTCUTS.map(({ where, rows }) => (
            <Fragment key={where}>
              <Table.Tr>
                <Table.Th colSpan={2} bg="var(--mantine-color-gray-0)">
                  {where}
                </Table.Th>
              </Table.Tr>
              {rows.map(({ combos, action }) => (
                <Table.Tr key={`${where}:${action}`}>
                  <Table.Td className="whitespace-nowrap">
                    <Keys combos={combos} />
                  </Table.Td>
                  <Table.Td>{action}</Table.Td>
                </Table.Tr>
              ))}
            </Fragment>
          ))}
        </Table.Tbody>
      </Table>
    </>
  );
}
