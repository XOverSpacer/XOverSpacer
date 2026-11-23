import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";

import { computeSlices, getScaffoldLength, type Design } from "@/backend/dna";
import { PREDEFINED_SEQUENCE } from "@/backend/dna/sequence/predefined";
import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { openProject, resetEphemeralStore } from "@/stores/ephemeralStore";
import {
  createProjectStore,
  openProjectStore,
  ProjectContext,
  type ProjectStore,
} from "@/stores/persistentProjectStore";
import { render } from "@/test-utils/render";

import { SequenceModal } from "./SequenceModal";

afterEach(() => resetEphemeralStore());

async function setup(design: Design) {
  const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
  openProject(store);
  const onClose = vi.fn();

  await render(
    <ProjectContext.Provider value={store}>
      <SequenceModal opened onClose={onClose} />
    </ProjectContext.Provider>,
  );
  return { store, onClose };
}

function scaffoldOf(design: Design) {
  return design.strands.find((s) => s.type === "scaffold")!;
}

function assigned(store: ProjectStore) {
  return store.store.getState().project.design.scaffoldSequences;
}

const assignButton = () => page.getByRole("button", { name: "Assign", exact: true });

async function useCustomSequence(sequence: string) {
  await page.getByRole("radio", { name: "Custom" }).click();
  await page.getByLabelText("Custom sequence").fill(sequence);
}

describe("SequenceModal", () => {
  test("assigns the default predefined sequence and closes", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const { store, onClose } = await setup(design);

    await assignButton().click();

    const expected = PREDEFINED_SEQUENCE[Object.keys(PREDEFINED_SEQUENCE)[0]];
    expect(assigned(store)?.[scaffoldOf(design).id]).toEqual({
      sequence: expected.split(""),
      startingPoint: 0,
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("assigns a custom sequence from the given starting point", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const length = getScaffoldLength(design, scaffoldOf(design).id);
    const { store, onClose } = await setup(design);

    await useCustomSequence("ac gt\n".repeat(Math.ceil(length / 4)));
    await page.getByLabelText("Starting point").fill("2");
    await assignButton().click();

    const result = assigned(store)?.[scaffoldOf(design).id];
    expect(result?.startingPoint).toBe(2);
    expect(result?.sequence.slice(0, 4)).toEqual(["A", "C", "G", "T"]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("a custom sequence shorter than the scaffold shows an error and assigns nothing", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const { store, onClose } = await setup(design);

    await useCustomSequence("ACGT");
    await assignButton().click();

    await expect.element(page.getByText(/Scaffold sequence is too short/)).toBeVisible();
    expect(assigned(store)).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
  });

  test("an invalid base shows an error", async () => {
    const { store } = await setup(convertCadnano(parseCadnano(honeycombSimple)));

    await useCustomSequence("ACXG");
    await assignButton().click();

    await expect.element(page.getByText("Invalid DNA base: X")).toBeVisible();
    expect(assigned(store)).toBeUndefined();
  });

  test("a starting point past the end of the sequence shows an error", async () => {
    const { store } = await setup(convertCadnano(parseCadnano(honeycombSimple)));

    await page.getByLabelText("Starting point").fill("99999");
    await assignButton().click();

    await expect.element(page.getByText("Starting point is outside the sequence")).toBeVisible();
    expect(assigned(store)).toBeUndefined();
  });

  test("editing the sequence clears the error", async () => {
    await setup(convertCadnano(parseCadnano(honeycombSimple)));

    await useCustomSequence("ACXG");
    await assignButton().click();
    await expect.element(page.getByText("Invalid DNA base: X")).toBeVisible();

    await page.getByLabelText("Custom sequence").fill("ACG");
    await expect.element(page.getByText("Invalid DNA base: X")).not.toBeInTheDocument();
  });

  test("Cancel closes without assigning", async () => {
    const { store, onClose } = await setup(convertCadnano(parseCadnano(honeycombSimple)));

    await page.getByRole("button", { name: "Cancel" }).click();

    expect(onClose).toHaveBeenCalledOnce();
    expect(assigned(store)).toBeUndefined();
  });

  test("a design with no scaffold says so", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    design.strands = design.strands.filter((s) => s.type !== "scaffold");
    const { onClose } = await setup(design);

    await assignButton().click();

    await expect.element(page.getByText("This design has no scaffold strand")).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });

  test("warns before a sequence that N spacers run out early, then assigns anyway", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const scaffold = scaffoldOf(design);
    // an N spacer on the first sliced scaffold crossover uses up 2 bases of the sequence
    const sliced = computeSlices(design)
      .slices.flatMap((slice) => slice.crossovers)
      .find((c) => c.strandType === "scaffold")!;
    scaffold.crossovers.find((c) => c.crossoverId === sliced.crossoverId)!.spacer = ["N", "N"];
    const length = getScaffoldLength(design, scaffold.id);
    const { store, onClose } = await setup(design);

    await useCustomSequence("A".repeat(length));
    await assignButton().click();

    await expect.element(page.getByText("Not enough unpaired scaffold")).toBeVisible();
    expect(assigned(store)).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();

    await page.getByRole("button", { name: "Assign anyway" }).click();

    expect(assigned(store)?.[scaffold.id].sequence).toHaveLength(length);
    expect(onClose).toHaveBeenCalledOnce();
  });

  test("a design with several scaffolds lets you choose which one to assign", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const first = scaffoldOf(design);
    const second = { ...structuredClone(first), id: 9999 };
    second.crossovers = second.crossovers.map((c, i) => ({ ...c, crossoverId: 90000 + i }));
    design.strands.push(second);
    const { store } = await setup(design);

    await page.getByLabelText("Scaffold strand").first().click();
    await page.getByRole("option", { name: /^Scaffold 9999:/ }).click();
    await assignButton().click();

    expect(Object.keys(assigned(store) ?? {})).toEqual(["9999"]);
  });
});
