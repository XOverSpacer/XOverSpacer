import { Box, Flex, Paper, Stack, TableOfContents, Text } from "@mantine/core";
import { useEffect } from "react";

import { PAGE_SCROLL_ID } from "@/app/pageScroll";
import { Logo } from "@/components/Logo/Logo";
import { HELP_SECTIONS } from "@/features/Help/helpSections";
import { Section } from "@/features/Help/shared";

// the contents sidebar is built from the h2/h3 headings inside this element
const CONTENT_ID = "help-content";

// distance (px) from the top of the window at which a heading counts as the current one.
// when jumped to, headings land about 50px below the navbar
const SCROLL_OFFSET = 124;

const SCROLL_SPY_OPTIONS = {
  selector: `#${CONTENT_ID} :is(h2)[id]`,
  offset: SCROLL_OFFSET,
  scrollHost: {
    get current() {
      return document.getElementById(PAGE_SCROLL_ID);
    },
  },
};

export function HelpPage() {
  useEffect(() => {
    document.title = "Help | X-OverSpacer";
  }, []);

  useEffect(() => {
    const scrollToHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const heading = id ? document.getElementById(id) : null;
      if (heading?.closest(`#${CONTENT_ID}`)) heading.scrollIntoView({ behavior: "instant" });
    };

    // jump straight there when the page opens, glide when a link on the page is clicked
    scrollToHash();
    const onHashChange = () => scrollToHash();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    // full-width row: contents pinned by the left edge, article starts right beside it
    <Box px="md" py="lg">
      <Flex align="flex-start" gap="xl">
        {/* table of contents */}
        <Box
          component="nav"
          aria-label="Contents"
          className="sticky top-5 max-h-[calc(100dvh-8rem)] w-60 shrink-0 overflow-y-auto"
        >
          <Paper withBorder p="sm" radius="md">
            <Flex justify="center" my="sm">
              <Logo variant="colour" height={36} />
            </Flex>

            <Text size="xs" fw={700} c="dimmed" tt="uppercase" px="sm" mb={6}>
              Contents
            </Text>
            <TableOfContents
              variant="light"
              size="sm"
              radius="sm"
              minDepthToOffset={2}
              depthOffset={28}
              scrollSpyOptions={SCROLL_SPY_OPTIONS}
              getControlProps={({ data }) => ({
                onClick: () => {
                  data.getNode().scrollIntoView({ behavior: "instant" });
                  window.history.replaceState(null, "", `#${data.id}`);
                },
                children: data.value,
              })}
            />
          </Paper>
        </Box>

        {/* extra LENGTHY so entire final section can be scrolled through */}
        <Box className="max-w-4xl min-w-0 flex-1 pb-[60dvh]">
          {/* fade effect at top of page */}
          <div className="pointer-events-none sticky top-5 z-10 h-0" aria-hidden>
            <div className="absolute -inset-x-1 bottom-2 h-3 bg-(--page-bg)" />
            <div className="absolute -inset-x-1 bottom-0 h-2 bg-linear-to-b from-(--page-bg) to-transparent" />
          </div>

          {/*
            actual help page
            maps sections to their components
            */}
          <Stack component="article" id={CONTENT_ID} gap="md">
            {HELP_SECTIONS.map(({ id, title, Component, highlight }) => (
              <Section key={id} id={id} title={title} highlight={highlight}>
                <Component />
              </Section>
            ))}
          </Stack>
        </Box>
      </Flex>
    </Box>
  );
}
