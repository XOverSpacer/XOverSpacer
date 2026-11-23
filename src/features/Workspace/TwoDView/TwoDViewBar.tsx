import { ActionIcon, Flex, Group, Title, Tooltip } from "@mantine/core";
import { Ban, CheckCheck, Pipette, ZoomIn, ZoomOut } from "lucide-react";

interface TwoDViewBarProps {
  showSelectAll: boolean;
  showDeselectAll: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onAlternateColours: () => void;
}

export const TwoDViewBar = ({
  showSelectAll,
  showDeselectAll,
  onZoomIn,
  onZoomOut,
  onSelectAll,
  onDeselectAll,
  onAlternateColours,
  canZoomIn,
  canZoomOut,
}: TwoDViewBarProps) => {
  return (
    <Flex
      align="center"
      justify="space-between"
      className={"mb-2 w-full rounded-lg p-2 shadow-xs"}
      bg="white"
    >
      <Title ml="xs" order={2}>
        2D View
      </Title>
      <Group gap="xs" justify="center" mr="xs">
        <Tooltip label="Select all">
          <ActionIcon
            variant="default"
            size="xl"
            aria-label="Select all"
            onClick={onSelectAll}
            disabled={!showSelectAll}
          >
            <CheckCheck size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label="Deselect all">
          <ActionIcon
            variant="default"
            size="xl"
            aria-label="Deselect all"
            onClick={onDeselectAll}
            disabled={!showDeselectAll}
          >
            <Ban size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label="Zoom in">
          <ActionIcon
            variant="default"
            size="xl"
            aria-label="Zoom in"
            onClick={onZoomIn}
            disabled={!canZoomIn}
          >
            <ZoomIn size={20} />
          </ActionIcon>
        </Tooltip>

        <Tooltip label="Zoom out">
          <ActionIcon
            variant="default"
            size="xl"
            aria-label="Zoom out"
            onClick={onZoomOut}
            disabled={!canZoomOut}
          >
            <ZoomOut size={20} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Alternate heat map colours">
          <ActionIcon
            variant="default"
            size="xl"
            aria-label="Alternate heat map colours"
            onClick={onAlternateColours}
          >
            <Pipette size={20} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Flex>
  );
};
