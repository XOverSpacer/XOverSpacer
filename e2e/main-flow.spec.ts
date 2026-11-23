import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

const DESIGN = "examples/Square-4helix-Simple.json";
const HONEYCOMB = "examples/Honeycomb-6helix-Simple.json";
const SQUARE_CSV = "examples/Square-4helix-Simple.csv";
const HONEYCOMB_CSV = "examples/Honeycomb-6helix-Simple.csv";

// imports a caDNAno file from the Home page (square example by default) and waits for the workspace
async function importDesign(page: Page, file = DESIGN) {
  await page.goto("/");
  // works even if the file input is hidden behind an "Import" button
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await expect(page.getByRole("heading", { name: "3D View" })).toBeVisible();
}

test("Help restores its scroll position after switching tabs", async ({ page }) => {
  await importDesign(page);
  const helpTab = page.getByRole("link", { name: "Help", exact: true });
  const scrollHost = page.locator("#page-scroll");
  const scrollTop = () => scrollHost.evaluate((element) => element.scrollTop);

  await helpTab.click();
  await expect(page).toHaveURL(/\/help$/);
  await scrollHost.evaluate((element) => {
    element.scrollTop = 725;
  });
  await expect.poll(scrollTop).toBe(725);

  for (const tab of ["Home", "Workspace"]) {
    await page.getByRole("link", { name: tab, exact: true }).click();
    await expect(page).not.toHaveURL(/\/help$/);
    await helpTab.click();
    await expect(page).toHaveURL(/\/help$/);
    await expect.poll(scrollTop).toBe(725);
  }
});

// assigns m13mp18 from starting point 0 to match the examples
async function assignSequence(page: Page) {
  await page.getByRole("button", { name: "Sequence" }).click();
  await page.getByRole("combobox", { name: "Predefined sequence" }).click();
  await page.getByRole("option", { name: /m13mp18/i }).click();
  await page.getByRole("button", { name: "Assign" }).click();
  // scaffold spacers can trigger a warning first; confirm it
  const assignAnyway = page.getByRole("button", { name: "Assign anyway" });
  if (await assignAnyway.isVisible()) {
    await assignAnyway.click();
  }
  await expect(page.getByRole("dialog")).toBeHidden();
}

// clicks an Export menu item and returns the downloaded file's name and text
async function exportFile(page: Page, item: RegExp) {
  await page.getByRole("button", { name: "Export" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: item }).click(),
  ]);
  const path = await download.path();
  return { name: download.suggestedFilename(), text: readFileSync(path, "utf8") };
}

// Start,End,Sequence,Length of each row (colour left out), sorted so order doesn't matter
function csvRows(csv: string): string[] {
  return csv
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split(",").slice(0, 4).join(","))
    .toSorted();
}

test("importing a caDNAno file opens it in the workspace", async ({ page }) => {
  await importDesign(page);

  // the main panels are shown
  await expect(page.getByRole("heading", { name: "3D Layers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "X-over Slices" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "3D View" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2D View" })).toBeVisible();

  // the project is named after the file (the workspace sets the tab title to the project name)
  await expect(page).toHaveTitle(/Square-4helix-Simple/);

  // top bar actions should be available
  await expect(page.getByRole("button", { name: "Sequence" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Export" })).toBeVisible();

  // nothing is selected yet, so spacers can't be edited
  await expect(page.getByRole("button", { name: "Edit spacers" })).toBeDisabled();
});

test("CSV export matches the square example", async ({ page }) => {
  await importDesign(page);
  await assignSequence(page);

  const csv = await exportFile(page, /csv/i);

  expect(csv.name).toMatch(/\.csv$/);
  expect(csv.text.split(/\r?\n/)[0]).toBe("Start,End,Sequence,Length,Color");
  expect(csvRows(csv.text)).toEqual(csvRows(readFileSync(SQUARE_CSV, "utf8")));
});

test("oxView export is a valid file with paired bases", async ({ page }) => {
  await importDesign(page);
  await assignSequence(page);

  const oxview = await exportFile(page, /oxview/i);
  const file = JSON.parse(oxview.text);
  const monomers = file.systems[0].strands.flatMap((s: { monomers: unknown[] }) => s.monomers);

  expect(oxview.name).toMatch(/\.oxview$/);
  expect(file.systems[0].strands.length).toBeGreaterThan(1);
  expect(monomers.some((m: { bp?: number }) => m.bp !== undefined)).toBe(true);
});

test("a short scaffold sequence shows an error instead of assigning", async ({ page }) => {
  await importDesign(page);

  await page.getByRole("button", { name: "Sequence" }).click();
  await page.getByLabel("Custom").check();
  await page.getByLabel("Custom sequence").fill("ACGT");
  await page.getByRole("button", { name: "Assign" }).click();

  await expect(page.getByText(/too short/i)).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a project can be deleted from the Home page", async ({ page }) => {
  await importDesign(page);
  await page.goto("/");

  await page.getByRole("button", { name: "Delete project" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete project" }).click();

  await expect(page.getByText("No projects imported yet")).toBeVisible();
});
async function selectAllSlices(page: Page) {
  // the 3D view's canvas: the 2D view's canvases sit inside Konva's container, so skip those
  const canvas = page.locator("canvas:not(.konvajs-content canvas)").first();
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(1000);

  // send Shift+pointer events straight to the canvas
  const box = (await canvas.boundingBox())!;
  const left = box.x;
  const top = box.y;
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const drag = (type: string, x: number, y: number) =>
    canvas.dispatchEvent(type, { clientX: x, clientY: y, shiftKey: true, bubbles: true });

  await drag("pointerdown", left, top);
  await drag("pointermove", (left + right) / 2, (top + bottom) / 2);
  await drag("pointermove", right, bottom);
  await drag("pointerup", right, bottom);
}

test("setting spacers on selected crossovers adds T's to the staples", async ({ page }) => {
  await importDesign(page, HONEYCOMB);
  await page.getByLabel("Vertical").check();
  await page.getByLabel("Up (60°)").check();

  // scaffolds and staples start hidden, and slices only show on visible strands
  await page.getByRole("button", { name: /scaffold/i }).click();
  await page.getByRole("button", { name: /staple/i }).click();

  // Shift+drag
  await selectAllSlices(page);

  // select every crossover
  const selectAll = page.getByRole("button", { name: "Select all", exact: true });
  await expect(selectAll).toBeEnabled();
  await selectAll.click();

  // crossovers are selected now, so spacers can be edited
  await expect(page.getByRole("button", { name: "Edit spacers" })).toBeEnabled();
  await page.getByRole("button", { name: "Edit spacers" }).click();
  await page.getByLabel("Spacer count").fill("4");
  await page.getByRole("button", { name: /set spacers/i }).click();

  await assignSequence(page);
  const csv = await exportFile(page, /csv/i);

  // the staples changed compared to the honeycomb example and contain the spacer bases
  expect(csvRows(csv.text)).not.toEqual(csvRows(readFileSync(HONEYCOMB_CSV, "utf8")));
  expect(csv.text).toContain("TTTT");
});

test("full flow: import, add spacers, assign a sequence and export every format", async ({
  page,
}) => {
  await importDesign(page, HONEYCOMB);
  await expect(page).toHaveTitle(/Honeycomb-6helix-Simple/);

  await page.getByLabel("Vertical").check();
  await page.getByLabel("Up (60°)").check();
  await page.getByRole("button", { name: "Show Scaffolds" }).click();
  await page.getByRole("button", { name: "Show Staples" }).click();

  await selectAllSlices(page);
  await page.getByRole("button", { name: "Select all", exact: true }).click();

  await page.getByRole("button", { name: "Edit spacers" }).click();
  await page.getByLabel("Spacer count").fill("4");
  await page.getByRole("button", { name: /set spacers/i }).click();

  await assignSequence(page);

  //  CSV: has the spacer T's and is different from the design without spacers
  const csv = await exportFile(page, /csv/i);
  expect(csv.name).toMatch(/\.csv$/);
  expect(csv.text).toContain("TTTT");
  expect(csvRows(csv.text)).not.toEqual(csvRows(readFileSync(HONEYCOMB_CSV, "utf8")));

  //  oxView: valid file, still has paired bases with spacers in it
  const oxview = await exportFile(page, /oxview/i);
  const file = JSON.parse(oxview.text);
  const monomers = file.systems[0].strands.flatMap((s: { monomers: unknown[] }) => s.monomers);
  expect(oxview.name).toMatch(/\.oxview$/);
  expect(monomers.some((m: { bp?: number }) => m.bp !== undefined)).toBe(true);

  //  project backup: valid JSON
  const backup = await exportFile(page, /backup/i);
  expect(backup.name).toMatch(/\.json$/);
  expect(() => JSON.parse(backup.text)).not.toThrow();
});
