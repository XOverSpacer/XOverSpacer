import { Paper, Group, Text, Box } from "@mantine/core";
import { Link, useRoute } from "wouter";

import { Logo } from "@/components/Logo/Logo";
import { useEphemeralStore } from "@/stores/ephemeralStore";

interface LinkInfo {
  id: string;
  label: string;
  route: string;
}

type TabProps = LinkInfo;

function Tab(item: TabProps) {
  const href = `/${item.route}`;
  const [isActive] = useRoute(href);

  return (
    <Link
      href={href}
      className={`relative rounded-md px-4 py-2 ${isActive ? "bg-primary-50" : "bg-transparent"}`}
    >
      <Text size="sm" fw={isActive ? 600 : 500} c={isActive ? "brand.7" : "gray.7"}>
        {item.label}
      </Text>
      {isActive && (
        <Box
          bg="brand.6"
          style={{
            position: "absolute",
            bottom: 2,
            left: "50%",
            transform: "translateX(-50%)",
            width: "20%",
            height: 3,
            borderRadius: 2,
          }}
        />
      )}
    </Link>
  );
}

export function Navbar() {
  const [isWorkspace, routeParams] = useRoute("/project/:projectId");
  const currentProjectId = useEphemeralStore(
    (state) => state.currentProject?.store.getState().projectId,
  );
  // prioritise consistency with router
  const projectId = isWorkspace ? routeParams.projectId : currentProjectId;

  const items: LinkInfo[] = [
    { id: "home", label: "Home", route: "" },
    ...(projectId === undefined
      ? []
      : [{ id: "workspace", label: "Workspace", route: `project/${projectId}` }]),
    { id: "help", label: "Help", route: "help" },
  ];

  return (
    <Paper
      className="m-4 rounded-lg px-2 py-2 short:mt-0 short:mr-0 short:mb-3 short:ml-0 short:rounded-none short:pr-6 short:pl-6"
      shadow="xs"
      bg="white"
    >
      <Group gap="sm" wrap="nowrap" align="center" style={{ minWidth: "max-content" }}>
        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          <Link href="/" className="flex items-center px-2" aria-label="Go to home">
            <Logo height={28} responsive />
          </Link>
          {items.map((item) => (
            <Tab {...item} key={item.id} />
          ))}
        </Group>
        <Box id="workspace-topbar-slot" style={{ flex: "1 0 auto", minWidth: "max-content" }} />
      </Group>
    </Paper>
  );
}
