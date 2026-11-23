import squareSimple from "/examples/Square-4helix-Simple.json?raw";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";

import ambiguousJson from "@/backend/fileFormats/testData/ambiguous-honeycomb-6helix-672.json?raw";
import { deleteProject, getProjectList } from "@/backend/project";
import { resetEphemeralStore } from "@/stores/ephemeralStore";
import { openProjectStore } from "@/stores/persistentProjectStore";
import { render } from "@/test-utils/render";

import { HomePage } from "./Home.page";

beforeEach(async () => {
  for (const { projectId } of await getProjectList()) {
    await deleteProject(projectId);
  }
});
afterEach(() => resetEphemeralStore());

async function renderHome() {
  const location = memoryLocation({ path: "/", record: true });
  const { container } = await render(
    <Router hook={location.hook}>
      <HomePage />
    </Router>,
  );
  const input = container.ownerDocument.querySelector<HTMLInputElement>("input[type=file]")!;
  return { location, input };
}

function jsonFile(text: string, name: string) {
  return new File([text], name, { type: "application/json" });
}

describe("Home page import", () => {
  test("uploading a caDNAno file imports it and opens the project", async () => {
    const { location, input } = await renderHome();

    await userEvent.upload(input, jsonFile(squareSimple, "square.json"));

    await expect.poll(() => location.history.at(-1)).toMatch(/^\/project\/.+/);
    const projects = await getProjectList();
    expect(projects).toHaveLength(1);
    expect(location.history.at(-1)).toBe(`/project/${projects[0].projectId}`);
  });

  test("an ambiguous lattice asks which to use, then imports with it", async () => {
    const { location, input } = await renderHome();

    await userEvent.upload(input, jsonFile(ambiguousJson, "ambiguous.json"));

    const dialog = page.getByRole("dialog", { name: "Select Lattice Type" });
    await expect.element(dialog).toBeVisible();
    const importButton = dialog.getByRole("button", { name: "Import" });
    await expect.element(importButton).toBeDisabled();

    await dialog.getByRole("radio", { name: "Honeycomb" }).click();
    await importButton.click();

    await expect.poll(() => location.history.at(-1)).toMatch(/^\/project\/.+/);
    const [project] = await getProjectList();
    const store = await openProjectStore(project.projectId);
    expect(store.store.getState().project.design.lattice).toBe("honeycomb");
  });

  test("cancelling the lattice choice imports nothing", async () => {
    const { location, input } = await renderHome();

    await userEvent.upload(input, jsonFile(ambiguousJson, "ambiguous.json"));
    const dialog = page.getByRole("dialog", { name: "Select Lattice Type" });
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(await getProjectList()).toEqual([]);
    expect(location.history).toEqual(["/"]);
  });

  test("an invalid JSON file shows the import error", async () => {
    const { location, input } = await renderHome();

    await userEvent.upload(input, jsonFile("{ not json", "broken.json"));

    const dialog = page.getByRole("dialog", { name: "Import Failed" });
    await expect.element(dialog).toBeVisible();
    expect(await getProjectList()).toEqual([]);
    expect(location.history).toEqual(["/"]);
  });

  test("a file that is not JSON is rejected", async () => {
    const { input } = await renderHome();

    await userEvent.upload(input, new File(["hello"], "notes.txt", { type: "text/plain" }));

    await expect
      .element(page.getByText("Invalid file type. Please upload a JSON file."))
      .toBeVisible();
    expect(await getProjectList()).toEqual([]);
  });
});
