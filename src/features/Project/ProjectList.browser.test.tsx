import squareSimple from "/examples/Square-4helix-Simple.json?raw";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { deleteProject, getProjectList } from "@/backend/project";
import { resetEphemeralStore } from "@/stores/ephemeralStore";
import { createProjectStore } from "@/stores/persistentProjectStore";
import { render } from "@/test-utils/render";

import { ProjectList } from "./ProjectList";

async function clearProjects() {
  for (const { projectId } of await getProjectList()) {
    await deleteProject(projectId);
  }
}

function createProject(name: string) {
  return createProjectStore({ name, design: convertCadnano(parseCadnano(squareSimple)) });
}

beforeEach(clearProjects);
afterEach(() => resetEphemeralStore());

describe("ProjectList", () => {
  test("shows a card for each stored project", async () => {
    await createProject("First Project");
    await createProject("Second Project");

    await render(<ProjectList />);

    await expect.element(page.getByText("First Project")).toBeVisible();
    await expect.element(page.getByText("Second Project")).toBeVisible();
    await expect.element(page.getByText("No projects imported yet")).not.toBeInTheDocument();
  });

  test("shows the empty state when there are no projects", async () => {
    await render(<ProjectList />);

    await expect.element(page.getByText("No projects imported yet")).toBeVisible();
  });

  test("deleting a project removes its card and the stored project", async () => {
    const projectId = await createProject("Doomed Project");
    await render(<ProjectList />);

    await page.getByRole("button", { name: "Delete project" }).click();
    const dialog = page.getByRole("dialog");
    await expect.element(dialog.getByText("Doomed Project")).toBeVisible();

    await dialog.getByRole("button", { name: "Delete project" }).click();

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText("Doomed Project")).not.toBeInTheDocument();
    await expect.element(page.getByText("No projects imported yet")).toBeVisible();
    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(false);
  });

  test("cancelling the delete keeps the project", async () => {
    const projectId = await createProject("Kept Project");
    await render(<ProjectList />);

    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText("Kept Project")).toBeVisible();
    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(true);
  });

  test("pressing Escape cancels the delete", async () => {
    const projectId = await createProject("Escaped Project");
    await render(<ProjectList />);

    await page.getByRole("button", { name: "Delete project" }).click();
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText("Escaped Project")).toBeVisible();
    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(true);
  });
});
