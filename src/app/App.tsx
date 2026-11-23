import { Flex, MantineProvider } from "@mantine/core";

import theme from "./mantine-theme.ts";
import { Navbar } from "./Navbar.tsx";
import { Router } from "./Router.tsx";
export default function App() {
  return (
    <MantineProvider theme={theme}>
      <Flex direction="column" h="100dvh" w="100%">
        <Navbar />
        <Flex direction="column" flex={1} mih={0} style={{ overflowY: "auto" }}>
          <Router />
        </Flex>
      </Flex>
    </MantineProvider>
  );
}
