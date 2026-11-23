import { Menu } from "@mantine/core";
import type { ReactNode } from "react";

export type ExportType = "csv" | "oxview" | "oxdna" | "project";

interface ExportMenuProps {
  children: ReactNode;
  onExport: (type: ExportType) => void;
}

export function ExportMenu({ children, onExport }: ExportMenuProps) {
  return (
    <Menu>
      <Menu.Target>{children}</Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>Synthesis</Menu.Label>
        <Menu.Item fz="md" onClick={() => onExport("csv")}>
          CSV(.csv)
        </Menu.Item>
        <Menu.Divider />

        <Menu.Label>Simulation</Menu.Label>
        <Menu.Item fz="md" onClick={() => onExport("oxdna")}>
          oxDNA (.top + .dat)
        </Menu.Item>

        <Menu.Item fz="md" onClick={() => onExport("oxview")}>
          oxView (.oxview)
        </Menu.Item>

        <Menu.Divider />
        <Menu.Label>Project</Menu.Label>
        <Menu.Item fz="md" onClick={() => onExport("project")}>
          Project backup (.json)
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
