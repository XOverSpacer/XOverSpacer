import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";

import { ThreeDOpacity, type OpacitySettings, type LayerVisibility } from "./ThreeDOpacity";

// Test wrapper keeps the sliders controlled, just like Workspace.
function TestHarness({
  initial,
  onChange,
}: {
  initial: OpacitySettings;
  onChange?: (key: keyof OpacitySettings, value: number) => void;
}) {
  const [opacity, setOpacity] = useState(initial);

  // All layers are visible by default in these tests.
  const [visible, setVisible] = useState<LayerVisibility>({
    cylinders: true,
    scaffolds: true,
    staples: true,
  });

  const handleChange = (key: keyof OpacitySettings, value: number) => {
    setOpacity((prev) => ({ ...prev, [key]: value }));
    onChange?.(key, value);
  };

  const handleVisibilityChange = (key: keyof OpacitySettings, isVisible: boolean) => {
    setVisible((prev) => ({ ...prev, [key]: isVisible }));
  };

  return (
    <MantineProvider>
      <ThreeDOpacity
        opacity={opacity}
        visible={visible}
        onChange={handleChange}
        onVisibilityChange={handleVisibilityChange}
      />
    </MantineProvider>
  );
}

test("renders three opacity sliders with the correct values", async () => {
  const component = await render(
    <TestHarness initial={{ cylinders: 0.15, scaffolds: 0.5, staples: 1 }} />,
  );

  // Check that the Layers panel is rendered.
  await expect.element(component.getByText("3D Layers")).toBeVisible();

  await expect
    .element(component.getByRole("slider", { name: "Cylinders opacity" }))
    .toHaveAttribute("aria-valuenow", "15");

  await expect
    .element(component.getByRole("slider", { name: "Scaffolds opacity" }))
    .toHaveAttribute("aria-valuenow", "50");

  await expect
    .element(component.getByRole("slider", { name: "Staples opacity" }))
    .toHaveAttribute("aria-valuenow", "100");
});

test("converts slider percentage to opacity between 0 and 1", async () => {
  const onChange = vi.fn();

  const component = await render(
    <TestHarness initial={{ cylinders: 0.5, scaffolds: 1, staples: 1 }} onChange={onChange} />,
  );

  const slider = component.getByRole("slider").nth(0);

  slider.element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(slider).toHaveAttribute("aria-valuenow", "51");
  expect(onChange).toHaveBeenLastCalledWith("cylinders", 0.51);
});

test("changing one slider does not affect the others", async () => {
  const onChange = vi.fn();

  const component = await render(
    <TestHarness initial={{ cylinders: 0.15, scaffolds: 0.5, staples: 0.8 }} onChange={onChange} />,
  );

  const sliders = component.getByRole("slider");
  const staples = sliders.nth(2);

  staples.element().focus();
  await userEvent.keyboard("{Home}");

  await expect.element(staples).toHaveAttribute("aria-valuenow", "0");
  expect(onChange).toHaveBeenLastCalledWith("staples", 0);

  await expect.element(sliders.nth(0)).toHaveAttribute("aria-valuenow", "15");
  await expect.element(sliders.nth(1)).toHaveAttribute("aria-valuenow", "50");
});

test("modify visibility preserves the opacity value", async () => {
  const component = await render(
    <TestHarness initial={{ cylinders: 0.15, scaffolds: 0.5, staples: 0.8 }} />,
  );

  const staples = component.getByRole("slider", {
    name: "Staples opacity",
  });

  await component.getByRole("button", { name: "Hide Staples" }).click();

  await expect.element(staples).toBeDisabled();
  await expect.element(staples).toHaveAttribute("aria-valuenow", "80");

  await component.getByRole("button", { name: "Show Staples" }).click();
  await expect.element(staples).toBeEnabled();
  await expect.element(staples).toHaveAttribute("aria-valuenow", "80");
});
