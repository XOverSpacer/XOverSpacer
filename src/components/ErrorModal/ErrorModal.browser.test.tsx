import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";

import { render } from "@/test-utils/render";

import { ErrorModal } from "./ErrorModal";

describe("ErrorModal", () => {
  test("display the error title and message", async () => {
    await render(
      <ErrorModal
        opened={true}
        onClose={() => {}}
        title="Export Failed"
        message="Scaffold sequence has not been assigned"
      />,
    );

    await expect.element(page.getByRole("dialog")).toBeVisible();
    await expect.element(page.getByText("Export Failed")).toBeVisible();
    await expect.element(page.getByText("Scaffold sequence has not been assigned")).toBeVisible();
  });

  test("calls onClose when close buttom is clicked", async () => {
    const onClose = vi.fn();

    await render(
      <ErrorModal opened={true} onClose={onClose} title="Import Failed" message="Invalid JSON" />,
    );

    await page.getByRole("button", { name: "Close" }).click();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
