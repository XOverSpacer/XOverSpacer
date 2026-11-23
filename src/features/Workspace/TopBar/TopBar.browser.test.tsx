import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import { afterEach, describe, expect, test, vi } from "vitest";

import { createScaffoldSeq } from "@/backend/dna";
import { PREDEFINED_SEQUENCE } from "@/backend/dna/sequence/predefined";
import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { openProject, resetEphemeralStore, useEphemeralStore } from "@/stores/ephemeralStore";
import {
  createProjectStore,
  openProjectStore,
  ProjectContext,
} from "@/stores/persistentProjectStore";
import { render } from "@/test-utils/render";

import { TopBar } from "./TopBar";

describe("ExportMenuComponent", () => {
  afterEach(() => resetEphemeralStore());
  test("exporting to CSV downloads a CSV file based on the filename", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const scaffold = design.strands.find((s) => s.type === "scaffold")!;
    design.scaffoldSequences = {
      [scaffold.id]: createScaffoldSeq(PREDEFINED_SEQUENCE.m13mp18, 0, design, scaffold.id),
    };
    const store = await openProjectStore(
      await createProjectStore({ name: "Project.json", design }),
    );

    openProject(store);

    let spiedBlob: Blob | null = null;
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      if (blob instanceof Blob) {
        spiedBlob = blob;
      }
      return "mockurl";
    });

    let filename: string | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      filename = this.download;
    });

    const component = await render(
      <ProjectContext.Provider value={store}>
        <TopBar />
      </ProjectContext.Provider>,
    );

    await component.getByRole("button", { name: "Export" }).click();
    await component.getByRole("menuitem", { name: "CSV(.csv)" }).click();

    expect(filename).toBe("Project.csv");
    expect(spiedBlob).toBeInstanceOf(Blob);
    expect(spiedBlob!.type).toContain("text/csv");
  });

  test("buttons and shortcuts follow selection history", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);
    const component = await render(
      <ProjectContext.Provider value={store}>
        <TopBar />
      </ProjectContext.Provider>,
    );
    const undo = component.getByRole("button", { name: "Undo", exact: true });
    const redo = component.getByRole("button", { name: "Redo", exact: true });
    await expect.element(undo).toBeDisabled();
    await expect.element(redo).toBeDisabled();
    useEphemeralStore.setState({ selectedSlices: new Set([1, 2]) });
    await expect.element(undo).toBeEnabled();
    await undo.click();
    expect(useEphemeralStore.getState().selectedSlices.size).toBe(0);
    await expect.element(redo).toBeEnabled();
    // Tooltips affect layout in this fixture without the application's CSS.
    redo.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(useEphemeralStore.getState().selectedSlices).toEqual(new Set([1, 2]));
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }),
    );
    expect(useEphemeralStore.getState().selectedSlices.size).toBe(0);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Z", ctrlKey: true, shiftKey: true, bubbles: true }),
    );
    expect(useEphemeralStore.getState().selectedSlices).toEqual(new Set([1, 2]));
  });
});
