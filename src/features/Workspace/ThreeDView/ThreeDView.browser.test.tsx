import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import squareSimple from "/examples/Square-4helix-Simple.json?raw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";

import {
  computeSlices,
  visibleSlices,
  type Slice,
  type SliceOrientation,
  type StrandType,
} from "@/backend/dna";
import { convertCadnano, parseCadnano } from "@/backend/fileFormats";
import { setProjectName } from "@/backend/project";
import { openProject, resetEphemeralStore, useEphemeralStore } from "@/stores/ephemeralStore";
import {
  createProjectStore,
  openProjectStore,
  ProjectContext,
} from "@/stores/persistentProjectStore";
import { getProjectHistory } from "@/stores/projectHistoryStore";
import { shouldRunVrt } from "@/test-utils/platform";
import { render } from "@/test-utils/render";

import type { OpacitySettings } from "../ThreeDOpacity/ThreeDOpacity";
import { TopBar } from "../TopBar/TopBar";
import { CustomCameraControls } from "./CustomCameraControls";
import { ThreeDView } from "./ThreeDView";

const defaultOpacity: OpacitySettings = {
  cylinders: 1,
  scaffolds: 1,
  staples: 1,
};

describe("ThreeDViewComponent", () => {
  afterEach(() => resetEphemeralStore());
  beforeEach(() => {
    resetEphemeralStore();
  });

  test("the 3d canvas becomes visible after loading with browser enabled webgl", async () => {
    const design = convertCadnano(parseCadnano(squareSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);

    const component = await render(
      <ProjectContext.Provider value={store}>
        {/* ThreeDView needs a height to render and load correctly */}
        <div style={{ display: "flex", height: 600 }}>
          <ThreeDView orthographic={false} opacity={defaultOpacity} />
        </div>
      </ProjectContext.Provider>,
    );

    const canvas = component.container.querySelector("canvas")!;

    // we hide its visibility until its ready
    await expect.element(page.elementLocator(canvas)).toBeVisible();
  });

  test("marquee select selects every visible crossover", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);

    const orientations: ReadonlySet<SliceOrientation> = new Set(["vertical", "up_right"]);
    const strandTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);
    useEphemeralStore.setState({
      visibleSliceOrientations: orientations,
      visibleStrandTypes: strandTypes,
    });

    const component = await render(
      <ProjectContext.Provider value={store}>
        <div style={{ display: "flex", height: 600 }}>
          <ThreeDView orthographic={false} opacity={defaultOpacity} />
        </div>
      </ProjectContext.Provider>,
    );

    const canvas = component.container.querySelector("canvas")!;
    await expect.element(page.elementLocator(canvas)).toBeVisible();

    // sleep for extra 500ms to ensure it loads correctly
    await new Promise((resolve) => setTimeout(resolve, 500));

    const { left, top, right, bottom } = canvas.getBoundingClientRect();
    const drag = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: y, shiftKey: true, bubbles: true }),
      );
    const history = getProjectHistory(store);
    const entriesBefore = history.store.getState().undoStack.length;
    drag("pointerdown", left, top);
    drag("pointermove", (left + right) / 2, (top + bottom) / 2);
    drag("pointermove", right, bottom);
    drag("pointerup", right, bottom);

    const expected = visibleSlices(computeSlices(design), orientations, strandTypes).map(
      (s: Slice) => s.index,
    );

    // After the drag event ends we need to write for React to re-render
    await expect.poll(() => useEphemeralStore.getState().selectedSlices).toEqual(new Set(expected));
    expect(history.store.getState().undoStack).toHaveLength(entriesBefore + 1);
    history.undo();
    expect(useEphemeralStore.getState().selectedSlices.size).toBe(0);
    // The next drag must use the restored selection, rather than stale internal objects.
    drag("pointerdown", left, top);
    drag("pointermove", right, bottom);
    drag("pointerup", right, bottom);
    await expect.poll(() => useEphemeralStore.getState().selectedSlices).toEqual(new Set(expected));
    expect(history.store.getState().redoStack).toHaveLength(0);
  });

  test.each(["undo", "redo"] as const)(
    "%s shortcut cancels a live marquee and ignores its release",
    async (direction) => {
      const design = convertCadnano(parseCadnano(honeycombSimple));
      const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
      openProject(store);
      const history = getProjectHistory(store);
      const orientations: ReadonlySet<SliceOrientation> = new Set(["vertical", "up_right"]);
      const strandTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);
      useEphemeralStore.setState({
        visibleSliceOrientations: orientations,
        visibleStrandTypes: strandTypes,
      });
      setProjectName(store, "Edited");
      if (direction === "redo") history.undo();
      const component = await render(
        <ProjectContext.Provider value={store}>
          <TopBar />
          <div style={{ display: "flex", height: 600 }}>
            <ThreeDView orthographic={false} opacity={defaultOpacity} />
          </div>
        </ProjectContext.Provider>,
      );
      const canvas = component.container.querySelector("canvas")!;
      await expect.element(page.elementLocator(canvas)).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 500));
      const { left, top, right, bottom } = canvas.getBoundingClientRect();
      const drag = (type: string, x: number, y: number) =>
        canvas.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, shiftKey: true, bubbles: true }),
        );
      drag("pointerdown", left, top);
      drag("pointermove", right, bottom);
      await expect.poll(() => useEphemeralStore.getState().selectedSlices.size).toBeGreaterThan(0);
      canvas.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: direction === "undo" ? "z" : "y",
          ctrlKey: true,
          bubbles: true,
        }),
      );
      expect(useEphemeralStore.getState().selectedSlices.size).toBe(0);
      expect(store.store.getState().project.name).toBe(direction === "undo" ? "Project" : "Edited");
      const afterShortcut = history.store.getState();
      drag("pointermove", (left + right) / 2, (top + bottom) / 2);
      drag("pointerup", right, bottom);
      canvas.dispatchEvent(
        new MouseEvent("click", { clientX: right, clientY: bottom, bubbles: true }),
      );
      expect(useEphemeralStore.getState().selectedSlices.size).toBe(0);
      expect(history.store.getState()).toBe(afterShortcut);
      drag("pointerdown", left, top);
      drag("pointermove", right, bottom);
      drag("pointerup", right, bottom);
      await expect.poll(() => useEphemeralStore.getState().selectedSlices.size).toBeGreaterThan(0);
      expect(history.store.getState().undoStack).toHaveLength(afterShortcut.undoStack.length + 1);
    },
  );

  test.skipIf(!shouldRunVrt)(
    "orthographic camera can show a long design without clipping",
    async () => {
      await page.viewport(1200, 900);
      const design = convertCadnano(parseCadnano(squareSimple));

      const numPositions = 500;
      design.strands = design.helices.flatMap((helix, i) => {
        helix.numPositions = numPositions;
        const domain = { helixId: helix.id, start: 0, end: numPositions - 1 };
        return [
          {
            id: i * 2,
            type: "scaffold" as const,
            circular: false,
            domains: [{ ...domain, forward: true }],
            crossovers: [],
          },
          {
            id: i * 2 + 1,
            type: "staple" as const,
            circular: false,
            domains: [{ ...domain, forward: false }],
            crossovers: [],
          },
        ];
      });
      const store = await openProjectStore(await createProjectStore({ name: "looooong", design }));
      openProject(store);

      const component = await render(
        <ProjectContext.Provider value={store}>
          <div style={{ display: "grid", width: 1000, height: 750 }}>
            <ThreeDView orthographic opacity={defaultOpacity} />
          </div>
        </ProjectContext.Provider>,
      );

      const canvas = page.elementLocator(component.container.querySelector("canvas")!);
      await expect.element(canvas).toBeVisible();
      await expect.element(canvas).toMatchScreenshot("long-ortho-design");
    },
  );

  test("scrolling mouse zooms to the cursor in normal mode", async () => {
    const connectSpy = vi.spyOn(CustomCameraControls.prototype, "connect");
    const zoomSpy = vi.spyOn(CustomCameraControls.prototype, "zoomAtCursor");

    const design = convertCadnano(parseCadnano(squareSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);

    const component = await render(
      <ProjectContext.Provider value={store}>
        {/* ThreeDView needs a height to render and load correctly */}
        <div style={{ display: "flex", height: 600 }}>
          <ThreeDView orthographic={false} opacity={defaultOpacity} />
        </div>
      </ProjectContext.Provider>,
    );

    const canvas = component.container.querySelector("canvas")!;
    await expect.element(page.elementLocator(canvas)).toBeVisible();

    // sleep for extra 500ms to ensure it loads correctly
    await new Promise((resolve) => setTimeout(resolve, 500));

    const controls = connectSpy.mock.contexts.at(-1);
    if (!(controls instanceof CustomCameraControls)) {
      throw new Error("controls not created");
    }
    const zoomLevel = () => 1 / controls.distance;
    const before = zoomLevel();

    const { left, top, width, height } = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: -100000000, // crazy large delta that should be capped
        clientX: left + width * 0.75,
        clientY: top + height / 2,
      }),
    );

    expect(zoomSpy).toHaveBeenCalledOnce();
    const [delta, x, y] = zoomSpy.mock.calls[0];

    expect(delta).toBeLessThan(100);
    expect(delta).toBeGreaterThan(-100);
    // scale is -1 to 1, based on the clientX and clientY above
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0);

    // wait to finish zooming in
    await expect.poll(() => controls.active).toBe(false);

    const ratio = zoomLevel() / before;
    expect(ratio).toBeGreaterThan(1.1);
    expect(ratio).toBeLessThan(1.5);
  });
});
