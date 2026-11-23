import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { useColourScaleStore } from "@/stores/colourScaleStore";
import { render } from "@/test-utils/render";
import { DEFAULT_SCALE_NAME } from "@/utils/colourScaleOptions";

import { ColourScale } from "./ColourScale";
import { ColourScaleOptionsModal } from "./ColourScaleOptionsModal";

afterEach(() => {
  useColourScaleStore.setState({ paletteName: DEFAULT_SCALE_NAME, reversed: false });
  localStorage.clear();
});

describe("ColourScale", () => {
  test("shows max at the top and min at the bottom, with the highest colour first", async () => {
    const colours = ["rgb(1, 1, 1)", "rgb(2, 2, 2)", "rgb(3, 3, 3)"];
    const { container } = await render(
      <ColourScale colourScale={{ name: "test", colours }} min={2} max={9} />,
    );

    const strips = [...container.querySelectorAll<HTMLElement>("[style*='background-color']")];
    expect(strips.map((strip) => strip.style.backgroundColor)).toEqual(colours.toReversed());

    const labels = [...container.querySelectorAll("span")].map((span) => span.textContent);
    expect(labels).toEqual(["9", "2"]);
  });
});

describe("ColourScaleOptionsModal", () => {
  test("searching filters the scales", async () => {
    await render(<ColourScaleOptionsModal opened onClose={() => {}} />);

    await page.getByLabelText("Search colour scales").fill("virid");

    await expect.element(page.getByRole("button", { name: "viridis" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "magma" })).not.toBeInTheDocument();
  });

  test("a search with no matches says so", async () => {
    await render(<ColourScaleOptionsModal opened onClose={() => {}} />);

    await page.getByLabelText("Search colour scales").fill("zzz");

    await expect.element(page.getByText('No colour scales match "zzz"')).toBeVisible();
  });

  test("the saved scale starts selected", async () => {
    useColourScaleStore.setState({ paletteName: "magma", reversed: false });
    await render(<ColourScaleOptionsModal opened onClose={() => {}} />);

    await expect
      .element(page.getByRole("button", { name: "magma" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(page.getByRole("button", { name: DEFAULT_SCALE_NAME }))
      .toHaveAttribute("aria-pressed", "false");
  });

  test("Apply saves the chosen scale and reverse setting, then closes", async () => {
    const onClose = vi.fn();
    await render(<ColourScaleOptionsModal opened onClose={onClose} />);

    await page.getByRole("button", { name: "viridis" }).click();
    await page.getByLabelText("Reverse").click();
    await page.getByRole("button", { name: "Apply" }).click();

    expect(useColourScaleStore.getState()).toMatchObject({
      paletteName: "viridis",
      reversed: true,
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("closing without Apply keeps the saved scale", async () => {
    const onClose = vi.fn();
    await render(<ColourScaleOptionsModal opened onClose={onClose} />);

    await page.getByRole("button", { name: "viridis" }).click();
    await page.getByLabelText("Reverse").click();
    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
    expect(useColourScaleStore.getState()).toMatchObject({
      paletteName: DEFAULT_SCALE_NAME,
      reversed: false,
    });
  });
});

describe("colour scale store", () => {
  test("saves the chosen scale to localStorage so it survives a reload", () => {
    useColourScaleStore.getState().setPalette("viridis", true);

    const saved = JSON.parse(localStorage.getItem("colour-scale") ?? "null");
    expect(saved.state).toEqual({ paletteName: "viridis", reversed: true });
  });
});
