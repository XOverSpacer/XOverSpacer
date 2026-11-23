// Adapted from https://mantine.dev/guides/vitest/ to use vitest
import "@mantine/core/styles.css";
import { MantineProvider } from "@mantine/core";
import { render as testingLibraryRender } from "vitest-browser-react";

import theme from "@/app/mantine-theme.ts";

export function render(ui: React.ReactNode) {
  return testingLibraryRender(<>{ui}</>, {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <MantineProvider theme={theme} env="test">
        {children}
      </MantineProvider>
    ),
  });
}
