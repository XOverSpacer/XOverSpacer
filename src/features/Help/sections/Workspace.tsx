import {
  Box,
  Flex,
  Group,
  Kbd,
  List,
  Select,
  Slider,
  Splitter,
  Switch,
  Table,
  Text,
} from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { ScissorsLineDashed } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { latticeOrientations, type Lattice, type SliceOrientation } from "@/backend/dna";
import { CheckboxSelector } from "@/components/CheckboxSelector/CheckboxSelector";
import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";
import { useColourScaleStore } from "@/stores/colourScaleStore";
import { COLOUR_SCALE_OPTIONS, getScaleColours } from "@/utils/colourScaleOptions";
import { makeHexColourScale } from "@/utils/colourSelection";

import { ColourScale } from "../../Workspace/ColourScale/ColourScale";
import {
  ThreeDOpacity,
  type LayerVisibility,
  type OpacitySettings,
} from "../../Workspace/ThreeDOpacity/ThreeDOpacity";
import { ThreeDViewBar } from "../../Workspace/ThreeDViewBar/ThreeDViewBar";
import { TwoDViewBar } from "../../Workspace/TwoDView/TwoDViewBar";
// screenshots
import topBarUrl from "../assets/workspace-navbar.png";
import { HelpLink } from "../HelpLink";
import { Screenshot } from "../Screenshot";
import { HELP } from "../sectionIds";
import { SubHeading } from "../shared";

export function Workspace() {
  const demo = useWorkspaceDemo();

  return (
    <>
      {/* WORKSPACE INTRO */}
      <Text>
        The <b>Workspace</b> tab is where you edit a design. Its main five components are
        <HelpLink to={HELP.threeDLayers}> 3D layer</HelpLink>,
        <HelpLink to={HELP.xoverSlices}> X-over Slices</HelpLink>,
        <HelpLink to={HELP.threeDView}> 3D view</HelpLink>,
        <HelpLink to={HELP.twoDView}> 2D view</HelpLink>, and the
        <HelpLink to={HELP.topBar}> top bar</HelpLink> above it all.
      </Text>
      <Text>
        There is a draggable divider between the two view components to resize them. You can also
        press <Kbd>Shift</Kbd>+<Kbd>F</Kbd> to show the 3D view full screen, and <Kbd>Esc</Kbd>
        to restore the standard view.
      </Text>
      <LayoutDemo />

      {/* TOP BAR */}
      <SubHeading id={HELP.topBar}>Top bar</SubHeading>
      <Screenshot src={topBarUrl} />
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Project name:</b> click the box in the middle to rename the project. See{" "}
          <HelpLink to={HELP.projects}>Project management</HelpLink>.
        </List.Item>
        <List.Item>
          <b>Save status:</b> your work is saved automatically. See{" "}
          <HelpLink to={HELP.saving}>Saving</HelpLink>.
        </List.Item>
        <List.Item>
          <b>Undo and Redo:</b> hover a button to see which step it will undo or redo. Undoable
          actions include spacer edits, sequence assignment, renaming, and changes to the selection,
          slice orientations and strand visibility. Clears when the page reloads. Shortcuts:{" "}
          <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd> (undo) and <Kbd>Ctrl</Kbd>+<Kbd>Y</Kbd> (redo).
        </List.Item>
        <List.Item>
          <b>Sequence:</b> see <HelpLink to={HELP.sequence}>Assigning a scaffold sequence</HelpLink>
          .
        </List.Item>
        <List.Item>
          <b>Export:</b> see <HelpLink to={HELP.export}>Exporting files</HelpLink>.
        </List.Item>
      </List>

      <SubHeading id={HELP.threeDLayers}>3D layers</SubHeading>
      <Text>
        Controls what is visible in 3D view. Both <b>strands</b> and <b>crossover</b> visibility is
        determined by what is visible. That is, scaffold crossovers are not visible unless scaffolds
        are visible.
      </Text>
      <Flex justify="center">
        <DemoFrame maw={360}>
          <LayersPanel demo={demo} />
        </DemoFrame>
      </Flex>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Cylinders</b>, <b>Scaffolds</b> and <b>Staples</b> all have an opacity slider and an
          eye button that shows or hides the layer.
        </List.Item>
        <List.Item>
          Cylinder opacity automatically drops to 15% when you show a strand type.
        </List.Item>
        <List.Item>
          <b>Slices</b> controls how visible the slice markers are. At 0%, they are hidden and
          cannot be selected.
        </List.Item>
      </List>

      <SubHeading id={HELP.xoverSlices}>X-over slices</SubHeading>
      <Text>
        Independent selectors for which slices are shown in the 3D view. Different orientations
        offer different options for orientations.
      </Text>
      <Flex justify="center" gap="md" wrap="wrap">
        <OrientationsPanel lattice="square" />
        <OrientationsPanel lattice="honeycomb" />
      </Flex>

      <SubHeading id={HELP.threeDView}>3D view</SubHeading>
      <Text>Shows a 3D render of the design.</Text>

      <Text fw={600}>Camera Actions</Text>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Rotate:</b> drag with the left mouse button.
        </List.Item>
        <List.Item>
          <b>Pan:</b> drag with the right mouse button.
        </List.Item>
        <List.Item>
          <b>Zoom:</b> scroll, or use the toolbar buttons.
        </List.Item>
        <List.Item>
          <b>Axis Views:</b> Click on axes on the axis gizmo in the bottom-left corner to face
          parallel to that view.
        </List.Item>
      </List>

      <Text fw={600}>Toolbar</Text>
      <DemoFrame>
        <ThreeDBar demo={demo} />
      </DemoFrame>
      <ButtonTable
        rows={[
          {
            button: "Fit design to view",
            does: (
              <>
                Fits the entire design to the frame. Also <Kbd>Home</Kbd> or <Kbd>F</Kbd> key.
              </>
            ),
          },
          { button: "Zoom in / Zoom out", does: "Same as scrolling." },
          {
            button: "Orthographic / perspective",
            does: "Toggles between an orthographic and a perspective projection.",
          },
          {
            button: "Spacer heatmap",
            does: (
              <>
                Recolours the <b>staple strands</b> by how many spacers they contain and shows a
                legend. Staples must be visible to see it. The colours are the same as those chosen
                in the 2D view's heat map colours dialog (see below).
              </>
            ),
          },
          {
            button: "Full screen",
            does: (
              <>
                Makes the 3D view fill the whole window. <Kbd>Shift</Kbd>+<Kbd>F</Kbd> toggles it,{" "}
                <Kbd>Esc</Kbd> exits.
              </>
            ),
          },
        ]}
      />

      <Text fw={600}>Rendering guide</Text>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Cylinders</b> are double helices, i.e. paired bases. Strand colours come from caDNAno.
        </List.Item>
        <List.Item>
          <b>Cones</b> mark the 3′ end of a strand.
        </List.Item>
        <List.Item>
          <b>Dots</b> on a strand are insertions
        </List.Item>
        <List.Item>
          <b>Thin stretches</b> are deletions.
        </List.Item>
        <List.Item>
          <b>Translucent planes</b> are slices. See{" "}
          <HelpLink to={HELP.selecting}>Selecting slices and crossovers </HelpLink>
          for more information on how to select them.
        </List.Item>
        <List.Item>
          When a design has more than one scaffold, hovering a scaffold highlights it and shows its
          name.
        </List.Item>
      </List>

      <SubHeading id={HELP.twoDView}>2D view</SubHeading>
      <Text>Shows the crossovers of the selected slices from a front-on perspective.</Text>

      <Text fw={600}>Rendering Guide</Text>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Circles</b> are helices, preserving numbering from caDNAno.
        </List.Item>
        <List.Item>
          <b>Lines</b> between them are crossovers, coloured by how many spacers they hold.
        </List.Item>
        <List.Item>
          <b>Arrowheads</b> show the 5′ to 3′ direction of the crossover strand.
        </List.Item>
      </List>

      <Text fw={600}>Navigation</Text>
      <List listStyleType="disc" spacing={4}>
        <List.Item>
          <b>Pan:</b> drag with any mouse button.
        </List.Item>
        <List.Item>
          <b>Zoom:</b> scroll, or use the toolbar buttons.
        </List.Item>
      </List>

      <Text fw={600}>Toolbar</Text>
      <DemoFrame>
        <TwoDBar />
      </DemoFrame>
      <ButtonTable
        rows={[
          {
            button: "Select all / Deselect all",
            does: (
              <>
                Selects or clears every crossover shown. See{" "}
                <HelpLink to={HELP.selecting}>Selecting slices and crossovers</HelpLink>.
              </>
            ),
          },
          { button: "Zoom in / Zoom out", does: "Same as scrolling." },
          { button: "Heat map colours", does: "Opens the colour scale options, described below." },
        ]}
      />

      <Text fw={600}>Heat map colours</Text>
      <Text>
        You can configure the heat colour of your entire workspace (2D and 3D view) through the
        <b> colour scale options page</b>, which offers around 90 named scales, with a search box
        and a <b>Reverse</b> switch. Your configuration is kept between sessions
      </Text>

      <Flex justify="center">
        <LegendDemo />
      </Flex>
    </>
  );
}

// a table of toolbar buttons and what they do
function ButtonTable({ rows }: { rows: { button: string; does: ReactNode }[] }) {
  return (
    <Table withTableBorder withColumnBorders verticalSpacing="xs">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Button</Table.Th>
          <Table.Th>What it does</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr key={row.button}>
            <Table.Td className="whitespace-nowrap">{row.button}</Table.Td>
            <Table.Td>{row.does}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

// tinted backdrop for demo elements for that aesthetics TM
function DemoFrame({ children, maw }: { children: ReactNode; maw?: number }) {
  return (
    <Box bg="gray.1" p="sm" maw={maw} className="rounded-lg">
      {children}
    </Box>
  );
}

// mock state for demos
function useWorkspaceDemo() {
  const [opacity, setOpacity] = useState<OpacitySettings>({
    cylinders: 1,
    scaffolds: 1,
    staples: 1,
  });
  const [visible, setVisible] = useState<LayerVisibility>({
    cylinders: true,
    scaffolds: false,
    staples: false,
  });
  const [isOrtho, setOrtho] = useState(false);
  const [heatmap, setHeatmap] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);

  return {
    opacity,
    visible,
    isOrtho,
    heatmap,
    fullScreen,
    onOpacityChange: (key: keyof OpacitySettings, value: number) =>
      setOpacity((prev) => ({ ...prev, [key]: value })),
    onVisibilityChange: (key: keyof OpacitySettings, next: boolean) => {
      const noStrandsShown = !visible.scaffolds && !visible.staples;
      if (next && key !== "cylinders" && noStrandsShown) {
        setOpacity((prev) => ({ ...prev, cylinders: 0.15 }));
      }
      setVisible((prev) => ({ ...prev, [key]: next }));
    },
    toggleOrtho: () => setOrtho((v) => !v),
    toggleHeatmap: () => setHeatmap((v) => !v),
    toggleFullScreen: () => setFullScreen((v) => !v),
  };
}
type WorkspaceDemo = ReturnType<typeof useWorkspaceDemo>;

// layers
function LayersPanel({ demo }: { demo: WorkspaceDemo }) {
  return (
    <ThreeDOpacity
      opacity={demo.opacity}
      visible={demo.visible}
      onChange={demo.onOpacityChange}
      onVisibilityChange={demo.onVisibilityChange}
    />
  );
}

// slice orientations
const ORIENTATION_LABELS: Record<SliceOrientation, string> = {
  horizontal: "Horizontal",
  vertical: "Vertical",
  up_right: "Up (60°)",
  down_right: "Down (60°)",
};

// orientations
function OrientationsPanel({ lattice }: { lattice: Lattice }) {
  const orientations = latticeOrientations(lattice);
  const [selected, setSelected] = useState<ReadonlySet<SliceOrientation>>(
    () => new Set(orientations.slice(0, 1)),
  );

  return (
    <DemoFrame maw={300}>
      <Text size="sm" fw={600} mb="xs">
        {lattice === "square" ? "Square lattice" : "Honeycomb lattice"}
      </Text>

      <Box bg="white" className="rounded-lg border border-gray-300">
        <SubSectionTitleRow title="X-over Slices" icon={ScissorsLineDashed} titleOffsetY={2} />
        <CheckboxSelector
          options={orientations.map((value) => ({ value, label: ORIENTATION_LABELS[value] }))}
          selected={selected}
          onChange={setSelected}
        />
      </Box>
    </DemoFrame>
  );
}

// three D tool bar
function ThreeDBar({ demo }: { demo: WorkspaceDemo }) {
  return (
    <ThreeDViewBar
      fullScreen={demo.fullScreen}
      onToggleFullScreen={demo.toggleFullScreen}
      onHome={() => {}}
      onZoomIn={() => {}}
      onZoomOut={() => {}}
      isOrtho={demo.isOrtho}
      onToggleOrtho={demo.toggleOrtho}
      spacerHeatmap={demo.heatmap}
      onToggleSpacerHeatmap={demo.toggleHeatmap}
    />
  );
}

// two D tool bar
function TwoDBar() {
  return (
    <TwoDViewBar
      showSelectAll
      showDeselectAll
      canZoomIn
      canZoomOut={false}
      onZoomIn={() => {}}
      onZoomOut={() => {}}
      onSelectAll={() => {}}
      onDeselectAll={() => {}}
      onAlternateColours={() => {}}
    />
  );
}

// colour tool
const gradient = (colours: string[]) => `linear-gradient(in oklab to right, ${colours.join(", ")})`;

function LegendDemo() {
  const savedName = useColourScaleStore((s) => s.paletteName);
  const savedReversed = useColourScaleStore((s) => s.reversed);

  const [name, setName] = useState(savedName);
  const [reversed, setReversed] = useState(savedReversed);
  const [max, setMax] = useState(6);

  const scale = getScaleColours(name, reversed);
  const legendColours = [...new Set(makeHexColourScale(max + 1, scale.colours))];

  return (
    <DemoFrame maw={520}>
      <Flex direction="column" gap="sm">
        <Group wrap="nowrap" align="flex-end" gap="md">
          <Select
            label="Scale"
            data={COLOUR_SCALE_OPTIONS.map((option) => option.name)}
            value={name}
            onChange={(value) => value && setName(value)}
            searchable
            allowDeselect={false}
            className="flex-1"
          />
          <Switch
            label="Reverse"
            checked={reversed}
            onChange={(e) => setReversed(e.currentTarget.checked)}
            className="pb-2"
          />
        </Group>

        <div className="h-6 w-full rounded-sm" style={{ background: gradient(scale.colours) }} />

        <Group wrap="nowrap" align="stretch" gap="md">
          <Flex direction="column" gap={4} className="flex-1">
            <Text size="sm">Longest spacer: {max}</Text>
            <Slider
              min={1}
              max={100}
              step={1}
              value={max}
              onChange={setMax}
              thumbLabel="Longest spacer"
            />
          </Flex>
          <div className="flex h-40">
            <ColourScale
              colourScale={{ name: scale.name, colours: legendColours }}
              min={0}
              max={max}
            />
          </div>
        </Group>
      </Flex>
    </DemoFrame>
  );
}

// mini layout workshace
function LayoutBox({ label, className = "" }: { label: string; className?: string }) {
  return (
    <Flex
      align="center"
      justify="center"
      className={`min-h-0 rounded-lg border border-gray-300 bg-gray-200 text-center ${className}`}
    >
      <Text c="dimmed" fw={500} className="whitespace-pre-line">
        {label}
      </Text>
    </Flex>
  );
}

function LayoutDemo() {
  const [fullScreen, setFullScreen] = useState(false);

  // only hot key when hovering
  const hovered = useRef(false);
  useHotkeys([
    ["shift+f", () => hovered.current && setFullScreen((v) => !v)],
    ["escape", () => hovered.current && setFullScreen(false)],
  ]);

  return (
    <Box
      bg="gray.1"
      p="md"
      className="rounded-lg"
      aria-label="Workspace layout"
      onMouseEnter={() => (hovered.current = true)}
      onMouseLeave={() => (hovered.current = false)}
    >
      <Flex direction="column" gap="md" h={300}>
        {!fullScreen && <LayoutBox label="Top bar" className="h-10 shrink-0" />}
        <Flex direction="row" gap="md" className="min-h-0 flex-1">
          {!fullScreen && (
            <Flex direction="column" w={120} gap="md" className="shrink-0">
              <LayoutBox label="3D Layers" className="flex-1" />
              <LayoutBox label="X-over Slices" className="flex-1" />
            </Flex>
          )}
          {fullScreen ? (
            <LayoutBox label={"3D view\nFULL SCREEN MODE\n(esc to exit)"} className="flex-1" />
          ) : (
            <Splitter
              className="min-h-0 min-w-0 flex-1 select-none"
              onDragStartCapture={(event) => event.preventDefault()}
              classNames={{ handle: "bg-gray-300" }}
            >
              <Splitter.Pane defaultSize="67%" min="20%" className="mr-2 flex min-h-0">
                <LayoutBox label="3D view" className="flex-1" />
              </Splitter.Pane>
              <Splitter.Pane defaultSize="33%" min="20%" className="ml-2 flex min-h-0">
                <LayoutBox label="2D view" className="flex-1" />
              </Splitter.Pane>
            </Splitter>
          )}
        </Flex>
      </Flex>
    </Box>
  );
}
