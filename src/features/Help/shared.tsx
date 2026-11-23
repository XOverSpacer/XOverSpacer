import { List, Paper, Stack, Title } from "@mantine/core";
import type { ReactNode } from "react";

// a titled section in its own card
export function Section({
  id,
  title,
  highlight = false,
  children,
}: {
  id: string;
  title: string;
  highlight?: boolean;
  children: ReactNode;
}) {
  return (
    <Paper
      component="section"
      withBorder
      p="xl"
      radius="md"
      style={
        highlight
          ? {
              background: "light-dark(var(--mantine-primary-color-0), var(--mantine-color-dark-6))",
              borderColor:
                "light-dark(var(--mantine-primary-color-1), var(--mantine-primary-color-8))",
            }
          : undefined
      }
    >
      <Stack gap="sm">
        <Title order={2} id={id} className="scroll-mt-13.25">
          {title}
        </Title>
        {children}
      </Stack>
    </Paper>
  );
}

// a heading inside a section; shows up indented in the contents sidebar
export function SubHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Title order={3} size="h4" id={id} className="scroll-mt-12">
      {children}
    </Title>
  );
}

// only load when play is clicked
export function WalkthroughVideo({
  src,
  poster,
  width,
  height,
}: {
  src: string;
  poster: string;
  width: number;
  height: number;
}) {
  return (
    <video
      src={src}
      poster={poster}
      width={width}
      height={height}
      controls
      muted
      playsInline
      preload="none"
      className="block h-auto w-full rounded-md border border-gray-300 bg-gray-100"
    />
  );
}

//numbered steps
export function Steps({ children }: { children: ReactNode }) {
  return (
    <List type="ordered" listStyleType="decimal" spacing={6} withPadding>
      {children}
    </List>
  );
}
