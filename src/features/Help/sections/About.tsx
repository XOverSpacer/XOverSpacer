import { Anchor, Code, Text } from "@mantine/core";

export function About() {
  return (
    <>
      <Text size="sm">
        <Anchor href="https://github.com/XOverSpacer/XOverSpacer">GitHub repository</Anchor>
      </Text>
      <Text size="sm">
        Version: <Code className="break-all">{import.meta.env.VITE_APP_VERSION ?? "unknown"}</Code>
      </Text>
    </>
  );
}
