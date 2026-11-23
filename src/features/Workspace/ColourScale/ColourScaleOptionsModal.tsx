import {
  Button,
  Group,
  Modal,
  ScrollArea,
  SimpleGrid,
  Switch,
  Text,
  TextInput,
  UnstyledButton,
} from "@mantine/core";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { useColourScaleStore } from "@/stores/colourScaleStore";
import {
  COLOUR_SCALE_OPTIONS,
  DEFAULT_SCALE_NAME,
  getScaleColours,
} from "@/utils/colourScaleOptions";

interface ColourScaleOptionsModalProps {
  opened: boolean;
  onClose: () => void;
}

const gradient = (colours: string[]) => `linear-gradient(in oklab to right, ${colours.join(", ")})`;

export const ColourScaleOptionsModal = ({ opened, onClose }: ColourScaleOptionsModalProps) => (
  <Modal
    opened={opened}
    onClose={onClose}
    title="Heat map colours"
    styles={{
      title: {
        fontFamily: "var(--mantine-font-family-headings)",
        fontSize: "var(--mantine-h2-font-size)",
        fontWeight: "var(--mantine-h2-font-weight)",
        lineHeight: "var(--mantine-h2-line-height)",
      },
    }}
    size="lg"
    centered
    withCloseButton
  >
    <ColourScaleOptionsContent onClose={onClose} />
  </Modal>
);

function ColourScaleOptionsContent({ onClose }: { onClose: () => void }) {
  const savedName = useColourScaleStore((s) => s.paletteName);
  const savedReversed = useColourScaleStore((s) => s.reversed);
  const setPalette = useColourScaleStore((s) => s.setPalette);

  const [selected, setSelected] = useState(savedName);
  const [reversed, setReversed] = useState(savedReversed);
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? COLOUR_SCALE_OPTIONS.filter((option) => option.name.toLowerCase().includes(term))
      : COLOUR_SCALE_OPTIONS;
  }, [search]);

  const submit = () => {
    setPalette(selected, reversed);
    onClose();
  };

  return (
    <>
      <Group justify="space-between" mb="sm" wrap="nowrap">
        <TextInput
          placeholder="Search colour scales"
          aria-label="Search colour scales"
          leftSection={<Search size={18} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          classNames={{
            root: "flex-1",
            input: "placeholder:text-md placeholder:text-gray-600 text-md",
          }}
        />
        <Switch
          label="Reverse"
          checked={reversed}
          onChange={(e) => setReversed(e.currentTarget.checked)}
          classNames={{
            body: "items-center",
            label: "text-md p-2",
          }}
        />
      </Group>

      <ScrollArea.Autosize mah="55vh" offsetScrollbars>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {visible.map((option) => {
            const isSelected = option.name === selected;
            return (
              <UnstyledButton
                key={option.name}
                onClick={() => setSelected(option.name)}
                aria-pressed={isSelected}
                aria-label={option.name}
                className={`rounded-md border p-2 ${
                  isSelected ? "border-primary-500 ring-2 ring-primary-300" : "border-gray-300"
                }`}
              >
                <div
                  className="h-8 w-full rounded-sm"
                  style={{ background: gradient(getScaleColours(option.name, reversed).colours) }}
                />
                <Text size="sm" mt={4} fw={isSelected ? 600 : 400}>
                  {option.name}
                  {option.name === DEFAULT_SCALE_NAME ? " (default)" : ""}
                </Text>
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
        {visible.length === 0 && (
          <Text c="dimmed" ta="center" py="md">
            No colour scales match "{search}"
          </Text>
        )}
      </ScrollArea.Autosize>

      <Group justify="flex-end" mt="md">
        <Button onClick={submit}>Apply</Button>
      </Group>
    </>
  );
}
