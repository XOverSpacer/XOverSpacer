import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

import {
  computeSlices,
  createScaffoldSeq,
  getScaffoldLength,
  latticeOrientations,
  type Design,
  type SequenceBase,
  type StrandType,
} from "@/backend/dna";
import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { openProject, resetEphemeralStore, useEphemeralStore } from "@/stores/ephemeralStore";
import {
  createProjectStore,
  openProjectStore,
  ProjectContext,
  type ProjectStore,
} from "@/stores/persistentProjectStore";
import { getProjectHistory } from "@/stores/projectHistoryStore";
import { render } from "@/test-utils/render";

import { SelectedCrossover } from "./SelectedCrossover";

afterEach(() => resetEphemeralStore());

// the first crossover of this strand type that lies in a slice
function firstCrossover(design: Design, type: StrandType) {
  const crossover = computeSlices(design)
    .slices.flatMap((slice) => slice.crossovers)
    .find((c) => c.strandType === type)!;
  return { strandId: crossover.strandId, crossoverId: crossover.crossoverId };
}

// opens the design, shows every slice, selects the given crossovers and renders the panel
async function setup(design: Design, selected: number[]) {
  const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
  openProject(store);
  useEphemeralStore.setState({
    visibleSliceOrientations: new Set(latticeOrientations(design.lattice)),
    visibleStrandTypes: new Set(["scaffold", "staple"]),
    selectedCrossovers: new Set(selected),
  });

  await render(
    <ProjectContext.Provider value={store}>
      <SelectedCrossover />
    </ProjectContext.Provider>,
  );
  return store;
}

function spacerOf(store: ProjectStore, ref: { strandId: number; crossoverId: number }) {
  const strand = store.store.getState().project.design.strands.find((s) => s.id === ref.strandId)!;
  return strand.crossovers.find((c) => c.crossoverId === ref.crossoverId)!.spacer;
}

function setSpacer(
  design: Design,
  ref: { strandId: number; crossoverId: number },
  spacer: SequenceBase[],
) {
  const strand = design.strands.find((s) => s.id === ref.strandId)!;
  strand.crossovers.find((c) => c.crossoverId === ref.crossoverId)!.spacer = spacer;
}

const editButton = () => page.getByRole("button", { name: "Edit spacers" });
const countInput = () => page.getByLabelText("Spacer count");
const sequenceInput = () => page.getByLabelText("Spacer sequence");
const setButton = () => page.getByRole("button", { name: "Set spacers" });

describe("SelectedCrossover", () => {
  test("with nothing selected, editing is disabled", async () => {
    await setup(convertCadnano(parseCadnano(honeycombSimple)), []);

    await expect.element(page.getByPlaceholder("no crossovers selected")).toHaveValue("");
    await expect.element(editButton()).toBeDisabled();
  });

  test("describes the selected crossovers by slice", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    await setup(design, [firstCrossover(design, "staple").crossoverId]);

    const summary = page.getByPlaceholder("no crossovers selected");
    await expect
      .element(summary)
      .toHaveValue(expect.stringMatching(/^slice \S+: 1 crossover selected$/));
    await expect.element(editButton()).toBeEnabled();
  });

  test("setting a count on a staple crossover fills it with T's, and undo reverts it", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const ref = firstCrossover(design, "staple");
    const store = await setup(design, [ref.crossoverId]);

    await editButton().click();
    await countInput().fill("3");
    await setButton().click();

    expect(spacerOf(store, ref)).toEqual(["T", "T", "T"]);

    getProjectHistory(store).undo();
    expect(spacerOf(store, ref)).toEqual([]);
  });

  test("typing a sequence sets those bases and locks the count to its length", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const ref = firstCrossover(design, "staple");
    const store = await setup(design, [ref.crossoverId]);

    await editButton().click();
    await sequenceInput().fill("acg");

    await expect.element(countInput()).toHaveValue("3");
    await expect.element(countInput()).toBeDisabled();

    await setButton().click();
    expect(spacerOf(store, ref)).toEqual(["A", "C", "G"]);
  });

  test("an invalid base shows an error and cannot be set", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    await setup(design, [firstCrossover(design, "staple").crossoverId]);

    await editButton().click();
    await sequenceInput().fill("AXT");

    await expect.element(page.getByText("Invalid DNA base: X")).toBeVisible();
    await expect.element(setButton()).toBeDisabled();
  });

  test("starts with the existing spacer, and setting the same spacer is disabled", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const ref = firstCrossover(design, "staple");
    setSpacer(design, ref, ["T", "T"]);
    await setup(design, [ref.crossoverId]);

    await editButton().click();

    await expect.element(countInput()).toHaveValue("2");
    await expect.element(setButton()).toBeDisabled();

    await countInput().fill("4");
    await expect.element(setButton()).toBeEnabled();
  });

  test("the pane closes with its close button and with Escape", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    await setup(design, [firstCrossover(design, "staple").crossoverId]);

    await editButton().click();
    await page.getByRole("button", { name: "Close spacer pane" }).click();
    await expect.element(countInput()).not.toBeInTheDocument();
    await expect.element(editButton()).toBeEnabled();

    await editButton().click();
    await expect.element(countInput()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(countInput()).not.toBeInTheDocument();
  });
});

describe("SelectedCrossover scaffold confirmation", () => {
  test("a typed sequence on a scaffold crossover asks before extending the scaffold", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const ref = firstCrossover(design, "scaffold");
    const store = await setup(design, [ref.crossoverId]);

    await editButton().click();
    await sequenceInput().fill("AC");
    await setButton().click();

    const dialog = page.getByRole("dialog", { name: "Extend the scaffold?" });
    await expect.element(dialog).toBeVisible();
    expect(spacerOf(store, ref)).toEqual([]);

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(spacerOf(store, ref)).toEqual([]);

    await setButton().click();
    await page.getByRole("button", { name: "Extend scaffold" }).click();
    expect(spacerOf(store, ref)).toEqual(["A", "C"]);
  });

  test("a count on a scaffold crossover with no spare sequence warns about unpaired staples", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const scaffold = design.strands.find((s) => s.type === "scaffold")!;
    // exactly as long as the scaffold, so any N spacer runs the sequence out early
    const sequence = "A".repeat(getScaffoldLength(design, scaffold.id));
    design.scaffoldSequences = {
      [scaffold.id]: createScaffoldSeq(sequence, 0, design, scaffold.id),
    };
    const ref = firstCrossover(design, "scaffold");
    const store = await setup(design, [ref.crossoverId]);

    await editButton().click();
    await countInput().fill("2");
    await setButton().click();

    const dialog = page.getByRole("dialog", { name: "Not enough unpaired scaffold" });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog.getByText(/leave 2 staple nucleotides unpaired/)).toBeVisible();

    await dialog
      .getByRole("button", { name: "Yes, add the spacer and turn off this notification" })
      .click();

    expect(spacerOf(store, ref)).toEqual(["N", "N"]);
    expect(useEphemeralStore.getState().hideUnpairedStapleWarning).toBe(true);
  });

  test("a count on a scaffold crossover with no sequence assigned applies straight away", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const ref = firstCrossover(design, "scaffold");
    const store = await setup(design, [ref.crossoverId]);

    await editButton().click();
    await countInput().fill("2");
    await setButton().click();

    expect(spacerOf(store, ref)).toEqual(["N", "N"]);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });
});
