import { ActionIcon, Flex, Group, Title, Tooltip } from "@mantine/core";
import { Box, Flame, House, Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";

interface ThreeDViewBarProps {
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  onHome: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isOrtho: boolean;
  onToggleOrtho: () => void;
  spacerHeatmap: boolean;
  onToggleSpacerHeatmap: () => void;
}

export const ThreeDViewBar = ({
  fullScreen,
  onToggleFullScreen,
  onHome,
  onZoomIn,
  onZoomOut,
  isOrtho,
  onToggleOrtho,
  spacerHeatmap,
  onToggleSpacerHeatmap,
}: ThreeDViewBarProps) => {
  return (
    <Flex
      align="center"
      justify="space-between"
      className={
        "relative z-10 w-full rounded-lg p-2 shadow-xs" + (fullScreen ? " short:rounded-none" : "")
      }
      bg="white"
    >
      <Title ml="xs" order={2}>
        3D View
      </Title>
      <Group gap="xs" justify="center" mr="xs">
        <Tooltip label="Fit design to view (Home or F)">
          <ActionIcon variant="default" size="xl" aria-label="Home" onClick={onHome}>
            <House size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label="Zoom in">
          <ActionIcon variant="default" size="xl" aria-label="Zoom in" onClick={onZoomIn}>
            <ZoomIn size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label="Zoom out">
          <ActionIcon variant="default" size="xl" aria-label="Zoom out" onClick={onZoomOut}>
            <ZoomOut size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label={isOrtho ? "Switch to perspective view" : "Switch to orthographic view"}>
          <ActionIcon
            variant={isOrtho ? "filled" : "default"}
            size="xl"
            aria-label="Toggle Orthographic"
            onClick={onToggleOrtho}
          >
            <Box size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label={spacerHeatmap ? "Hide spacer heatmap" : "Show spacer heatmap"}>
          <ActionIcon
            variant={spacerHeatmap ? "filled" : "default"}
            size="xl"
            aria-label="Toggle spacer heatmap"
            aria-pressed={spacerHeatmap}
            onClick={onToggleSpacerHeatmap}
          >
            <Flame size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label={fullScreen ? "Exit full screen (Esc or Shift+F)" : "Full screen (Shift+F)"}>
          <ActionIcon
            variant="filled"
            size="xl"
            aria-label={fullScreen ? "Exit full screen" : "Full screen"}
            onClick={onToggleFullScreen}
          >
            {fullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
          </ActionIcon>
        </Tooltip>
      </Group>
    </Flex>
  );
};
