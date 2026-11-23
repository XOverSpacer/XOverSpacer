import exampleHoneycombUrl from "/examples/Honeycomb-6helix-Simple.json?url";
import exampleSquareUrl from "/examples/Square-4helix-Simple.json?url";
import { Anchor, Code, List, Table, Text } from "@mantine/core";

import honeycombPoster from "../assets/simple-honeycomb-poster.webp";
import honeycombVideo from "../assets/simple-honeycomb.mp4";
import squarePoster from "../assets/simple-square-poster.webp";
import squareVideo from "../assets/simple-square.mp4";
import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps, SubHeading, WalkthroughVideo } from "../shared";

// a staple whose length changes, as it appears in the CSV export
interface ResultRow {
  start: string;
  before: number;
  after: number;
  added: string;
}

const SQUARE_RESULT: ResultRow[] = [
  { start: "1[16]", before: 32, after: 34, added: "TT" },
  { start: "1[32]", before: 40, after: 43, added: "AAA" },
  { start: "2[68]", before: 53, after: 56, added: "AAA" },
  { start: "3[0]", before: 32, after: 35, added: "AAA" },
  { start: "3[32]", before: 32, after: 35, added: "AAA" },
];

const HONEYCOMB_RESULT: ResultRow[] = [
  { start: "1[14]", before: 42, after: 48, added: "TTT twice" },
  { start: "0[27]", before: 49, after: 55, added: "TTT twice" },
];

// displays filename and downloads file
function DesignLink({ name, url }: { name: string; url: string }) {
  return (
    <Anchor href={url} download={name} underline="never">
      <Code>{name}</Code>
    </Anchor>
  );
}

function ResultTable({ rows }: { rows: ResultRow[] }) {
  return (
    <Table withTableBorder withColumnBorders verticalSpacing="xs" w="auto">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Staple start</Table.Th>
          <Table.Th>Length before</Table.Th>
          <Table.Th>Length after</Table.Th>
          <Table.Th>Spacer added</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map(({ start, before, after, added }) => (
          <Table.Tr key={start}>
            <Table.Td>
              <Code>{start}</Code>
            </Table.Td>
            <Table.Td className="text-right tabular-nums">{before}</Table.Td>
            <Table.Td className="text-right tabular-nums">{after}</Table.Td>
            <Table.Td>
              <Code>{added}</Code>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

export function WorkedExamples() {
  return (
    <>
      <SubHeading id={HELP.example_sq}>Square lattice</SubHeading>
      <WorkedExampleSquare />

      <SubHeading id={HELP.example_hc}>Honeycomb lattice</SubHeading>
      <WorkedExampleHoneycomb />
    </>
  );
}

function WorkedExampleSquare() {
  return (
    <>
      <Text>
        In this example, we will add a 2-base spacer to the crossovers between helices 0 and 1, and
        an <Code>AAA</Code> spacer to the crossovers between helices 2 and 3.
      </Text>
      <WalkthroughVideo src={squareVideo} poster={squarePoster} width={1280} height={684} />
      <Steps>
        <List.Item>
          Download <DesignLink name="Square-4helix-Simple.json" url={exampleSquareUrl} /> and{" "}
          <HelpLink to={HELP.import}>import</HelpLink> it.
        </List.Item>
        <List.Item>
          In <b>3D Layers</b>, enable <b>Scaffolds</b> and <b>Staples</b>. Under{" "}
          <b>X-over Slices</b>, tick <b>Horizontal</b>.
        </List.Item>
        <List.Item>
          In the 3D view, <HelpLink to={HELP.selecting3d}>select</HelpLink> slices <Code>4|5</Code>,{" "}
          <Code>15|16</Code>, <Code>31|32</Code> and <Code>47|48</Code>.
        </List.Item>
        <List.Item>
          In the 2D view, <HelpLink to={HELP.selecting2d}>select</HelpLink> both crossovers between
          helices 0 and 1. One is on the scaffold and one is on a staple.
        </List.Item>
        <List.Item>
          Click <b>Edit spacers</b>, enter <Code>2</Code> in <b>Spacer count</b> and click{" "}
          <b>Set spacers</b>.
        </List.Item>
        <List.Item>
          Click <b>Deselect all</b> in the 2D view, then select the line between helices 2 and 3. It
          stands for all four crossovers there, two in each slice. We use <Code>Shift</Code> + drag
          to box-select it.
        </List.Item>
        <List.Item>
          Type <Code>AAA</Code> in <b>Spacer sequence</b> and click <b>Set spacers</b>.
        </List.Item>
        <List.Item>
          Click <b>Sequence</b>, choose <b>Predefined</b> and <Code>p7308</Code> with starting point{" "}
          <Code>0</Code>, and click <b>Assign</b>.
        </List.Item>
        <List.Item>
          Click <b>Export</b>. We exported in oxView format, but if you export in CSV format the
          results should match.
        </List.Item>
      </Steps>

      <Text>
        <b>Result:</b> in the CSV, these staples have increased in length, based on how many spacers
        were added.
      </Text>
      <ResultTable rows={SQUARE_RESULT} />
      <Text>
        The scaffold crossover at <Code>4|5</Code> gets its 2 bases from <Code>p7308</Code>, not
        from a staple. Every scaffold base after it shifts by two, so a few other staples change
        sequence too, without changing length.
      </Text>
    </>
  );
}

function WorkedExampleHoneycomb() {
  return (
    <>
      <Text>
        In this example, we will add a 3-base spacer to the staple crossovers between helices 0 and
        1, and between helices 0 and 5. These run at 60°, so they use the <b>Up (60°)</b> and{" "}
        <b>Down (60°)</b> slices.
      </Text>
      <WalkthroughVideo src={honeycombVideo} poster={honeycombPoster} width={1280} height={684} />
      <Steps>
        <List.Item>
          Download <DesignLink name="Honeycomb-6helix-Simple.json" url={exampleHoneycombUrl} /> and{" "}
          <HelpLink to={HELP.import}>import</HelpLink> it.
        </List.Item>
        <List.Item>
          In <b>3D Layers</b>, hide <b>Scaffolds</b> and show <b>Staples</b>, so only staple
          crossovers are shown. Under <b>X-over Slices</b>, tick <b>Up (60°)</b> and{" "}
          <b>Down (60°)</b>.
        </List.Item>
        <List.Item>
          In the 3D view, <HelpLink to={HELP.selecting3d}>select</HelpLink> slices <Code>6|7</Code>,{" "}
          <Code>20|21</Code> and <Code>27|28</Code>. We use <Code>Shift</Code> + drag to box-select
          them.
        </List.Item>
        <List.Item>
          In the 2D view, <HelpLink to={HELP.selecting2d}>select</HelpLink> the crossovers between
          helices 0 and 1, and between helices 0 and 5. The box under the 2D view should read{" "}
          <Code>slice 6|7: 1</Code>, <Code>slice 20|21: 2</Code> and <Code>slice 27|28: 1</Code>{" "}
          crossovers selected.
        </List.Item>
        <List.Item>
          Click <b>Edit spacers</b>, enter <Code>3</Code> in <b>Spacer count</b> and click{" "}
          <b>Set spacers</b>. Staple crossovers get <Code>TTT</Code>.
        </List.Item>
        <List.Item>
          Click <b>Sequence</b>, keep <b>Predefined</b> and <Code>m13mp18</Code> with starting point{" "}
          <Code>0</Code>, and click <b>Assign</b>.
        </List.Item>
        <List.Item>
          Click <b>Export</b> and choose <b>CSV</b>.
        </List.Item>
      </Steps>

      <Text>
        <b>Result:</b> the four crossovers sit on two staples, so each of them gains two{" "}
        <Code>TTT</Code> spacers.
      </Text>
      <ResultTable rows={HONEYCOMB_RESULT} />
      <Text>
        Staple <Code>1[14]</Code> also contains <Code>??</Code>, before and after. Part of it runs
        past the end of this small design's scaffold, so those bases have nothing to pair with.
      </Text>
    </>
  );
}
