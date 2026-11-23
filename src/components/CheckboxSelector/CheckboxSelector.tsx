import { Checkbox, Flex, Group } from "@mantine/core";

export interface CheckboxOption<T extends string> {
  value: T;
  label: string;
}

interface CheckboxSelectorProps<T extends string> {
  options: readonly CheckboxOption<T>[];
  selected: ReadonlySet<T>;
  onChange: (next: ReadonlySet<T>) => void;
  inactive?: boolean;
}

export const CheckboxSelector = <T extends string>({
  options,
  selected,
  onChange,
  inactive,
}: CheckboxSelectorProps<T>) => {
  return (
    <Checkbox.Group<T> value={[...selected]} onChange={(next) => onChange(new Set(next))}>
      <Group>
        <Flex direction="column" mx="sm">
          {options.map(({ value, label }) => (
            <Checkbox
              key={value}
              value={value}
              label={label}
              my="xs"
              size="md"
              variant="outline"
              classNames={{ label: inactive ? "text-dimmed" : undefined }}
            />
          ))}
        </Flex>
      </Group>
    </Checkbox.Group>
  );
};
