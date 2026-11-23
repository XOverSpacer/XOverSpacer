import { Flex, Group, Slider, Text, Box, ActionIcon, Divider } from "@mantine/core";
import { Eye, EyeOff, SlidersHorizontal } from "lucide-react";

import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";
import { useEphemeralStore } from "@/stores/ephemeralStore";

export interface OpacitySettings {
  cylinders: number;
  scaffolds: number;
  staples: number;
}

type OpacityKey = keyof OpacitySettings;

export type LayerVisibility = Record<OpacityKey, boolean>;

interface ThreeDOpacityProps {
  opacity: OpacitySettings;
  onChange: (key: OpacityKey, value: number) => void;
  visible: LayerVisibility;
  onVisibilityChange: (key: OpacityKey, visible: boolean) => void;
}

const controls = [
  { key: "cylinders", label: "Cylinders" },
  { key: "scaffolds", label: "Scaffolds" },
  { key: "staples", label: "Staples" },
] as const;

export const ThreeDOpacity = ({
  opacity,
  onChange,
  visible,
  onVisibilityChange,
}: ThreeDOpacityProps) => {
  const slicePercent = Math.round(useEphemeralStore((s) => s.sliceOpacity) * 100);

  return (
    <Box bg="white" className="rounded-lg border border-gray-300">
      <SubSectionTitleRow title="3D Layers" icon={SlidersHorizontal} />

      <Flex direction="column" gap="md" p="md">
        {controls.map(({ key, label }) => (
          <Flex key={key} direction="column" className="gap-0">
            {/* top label */}
            <Group>
              <Text size="md">{label}</Text>
              <Text size="sm" c="dimmed">
                {Math.round(opacity[key] * 100)}%
              </Text>
            </Group>

            <Group gap="sm" wrap="nowrap">
              {/* slider */}
              <Slider
                min={0}
                max={100}
                step={1}
                thumbLabel={`${label} opacity`}
                style={{ flex: 1, minWidth: 0 }}
                value={Math.round(opacity[key] * 100)}
                onChange={(value) => onChange(key, value / 100)}
                label={(value) => `${value}%`}
                disabled={!visible[key]}
              />

              {/* visibility toggle */}
              <ActionIcon
                variant={visible[key] ? "light" : "subtle"}
                size="lg"
                aria-label={`${visible[key] ? "Hide" : "Show"} ${label}`}
                aria-pressed={visible[key]}
                onClick={() => onVisibilityChange(key, !visible[key])}
              >
                {visible[key] ? <Eye size={18} /> : <EyeOff size={18} />}
              </ActionIcon>
            </Group>
          </Flex>
        ))}

        <Divider />

        <Flex direction="column" className="gap-0">
          {/* top label */}
          <Group>
            <Text size="md">Slices</Text>
            <Text size="sm" c="dimmed">
              {slicePercent}%
            </Text>
          </Group>

          {/* slider */}
          <Slider
            min={0}
            max={100}
            step={1}
            thumbLabel="Slices opacity"
            value={slicePercent}
            onChange={(value) => useEphemeralStore.setState({ sliceOpacity: value / 100 })}
            label={(value) => `${value}%`}
          />
        </Flex>
      </Flex>
    </Box>
  );
};
