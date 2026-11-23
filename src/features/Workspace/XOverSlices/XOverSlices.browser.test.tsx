import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import { afterEach, describe, expect, test } from "vitest";

import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { openProject, resetEphemeralStore, useEphemeralStore } from "@/stores/ephemeralStore";
import {
  createProjectStore,
  openProjectStore,
  ProjectContext,
} from "@/stores/persistentProjectStore";
import { getProjectHistory } from "@/stores/projectHistoryStore";
import { render } from "@/test-utils/render";

import { XOverSlicesSelector } from "./XOverSlices";

describe("XOverSlicesComponent", () => {
  afterEach(() => resetEphemeralStore());
  test("clicking vertical and up (60 degrees) updates the ephemeral storage", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));

    openProject(store);
    useEphemeralStore.setState({
      visibleStrandTypes: new Set(["scaffold", "staple"]),
    });

    const component = await render(
      <ProjectContext.Provider value={store}>
        <XOverSlicesSelector />
      </ProjectContext.Provider>,
    );

    const history = getProjectHistory(store);
    const entriesBefore = history.store.getState().undoStack.length;

    await component.getByLabelText("Vertical").click();
    await component.getByLabelText("Up (60°)").click();

    expect(useEphemeralStore.getState().visibleSliceOrientations).toMatchInlineSnapshot(`
      Set {
        "vertical",
        "up_right",
      }
    `);
    expect(history.store.getState().undoStack).toHaveLength(entriesBefore + 2);
    history.undo();
    await expect.element(component.getByLabelText("Up (60°)")).not.toBeChecked();
    expect(useEphemeralStore.getState().visibleSliceOrientations).toEqual(new Set(["vertical"]));
    history.redo();
    await expect.element(component.getByLabelText("Up (60°)")).toBeChecked();
  });
});
