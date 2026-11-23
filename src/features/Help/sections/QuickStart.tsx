import { Alert, List, Text } from "@mantine/core";
import { PlayCircle } from "lucide-react";

import { HelpLink } from "../HelpLink";
import { HELP } from "../sectionIds";
import { Steps } from "../shared";

export function QuickStart() {
  return (
    <>
      <Steps>
        <List.Item>
          <HelpLink to={HELP.import}>Import your caDNAno design</HelpLink> (.json) in the{" "}
          <b>Home</b> page. You will then be taken to the <b>Workspace</b> tab. <br />
          If you don't have any caDNAno designs yet, you can find some in the{" "}
          <b>
            <HelpLink to={HELP.examples}>worked examples</HelpLink>
          </b>
          .
        </List.Item>
        <List.Item>
          In{" "}
          <b>
            <HelpLink to={HELP.threeDLayers}>3D Layers</HelpLink>
          </b>
          , show <b>Scaffolds</b> and/or <b>Staples</b>.
        </List.Item>
        <List.Item>
          In{" "}
          <b>
            <HelpLink to={HELP.xoverSlices}>X-over Slices</HelpLink>
          </b>
          , tick an orientation. The slices appear in the <b>3D view</b>.
        </List.Item>
        <List.Item>
          In the{" "}
          <b>
            <HelpLink to={HELP.threeDView}>3D view</HelpLink>
          </b>
          , click the slices you want to work on.
        </List.Item>
        <List.Item>
          In the{" "}
          <b>
            <HelpLink to={HELP.twoDView}>2D view</HelpLink>
          </b>
          , click the crossovers you want to change.
        </List.Item>
        <List.Item>
          Add spacers to those crossovers by clicking{" "}
          <b>
            <HelpLink to={HELP.spacers}>Edit spacers</HelpLink>
          </b>
          .
        </List.Item>
        <List.Item>
          Click{" "}
          <b>
            <HelpLink to={HELP.sequence}>Sequence</HelpLink>
          </b>{" "}
          and assign a scaffold sequence.
        </List.Item>
        <List.Item>
          Click{" "}
          <b>
            <HelpLink to={HELP.export}>Export</HelpLink>
          </b>{" "}
          to download staple sequences (.csv) or files for oxView and oxDNA.
        </List.Item>
      </Steps>

      <Text fs="italic">
        Your work is <HelpLink to={HELP.saving}>saved automatically</HelpLink> as you work.
      </Text>

      <Alert
        // variant="filled"
        variant="light"
        icon={<PlayCircle size={20} />}
        title="Video walkthroughs"
        styles={{
          title: { fontSize: "var(--mantine-font-size-md)" },
          message: { fontSize: "var(--mantine-font-size-md)" },
        }}
      >
        Video walkthroughs showing the entire workflow can be found in the{" "}
        <b>
          <HelpLink to={HELP.examples}>worked examples</HelpLink>
        </b>
        .
      </Alert>
    </>
  );
}
