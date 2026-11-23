import honeycombSimple from "/examples/Honeycomb-6helix-Simple.json?raw";
import Konva from "konva";

import "@mantine/core/styles.css";
import { afterEach, describe, expect, test, vi } from "vitest";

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
import { render } from "@/test-utils/render";

import { TopBar } from "../TopBar/TopBar";
import { TwoDView } from "./TwoDView";

describe("TwoDViewComponent", () => {
  afterEach(() => resetEphemeralStore());
  test("marquee select user interaction selects every visible crossover", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);

    const orientations: ReadonlySet<SliceOrientation> = new Set(["vertical", "up_right"]);
    const strandTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);
    const slices = visibleSlices(computeSlices(design), orientations, strandTypes);
    useEphemeralStore.setState({
      visibleSliceOrientations: orientations,
      visibleStrandTypes: strandTypes,
      selectedSlices: new Set(slices.map((s: Slice) => s.index)),
    });

    const expectedCrossovers = new Set(
      slices.flatMap((s) => s.crossovers.map((ref) => ref.crossoverId)),
    );

    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});

    const component = await render(
      <ProjectContext.Provider value={store}>
        <TwoDView />
      </ProjectContext.Provider>,
    );

    await expect.poll(() => component.container.querySelector("canvas")).not.toBeNull();
    const canvas = component.container.querySelector("canvas")!;
    const stage = Konva.stages.find((s) => s.container().contains(canvas))!;
    const allLinesSelected = () => {
      const lines = stage.find<Konva.Line>("Line");
      return lines.length > 0 && lines.every((line) => (line.stroke() || line.fill()) === "red");
    };

    const { left, top, right, bottom } = canvas.getBoundingClientRect();
    const drag = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: y, shiftKey: true, bubbles: true }),
      );
    const history = getProjectHistory(store);
    const before = history.store.getState().undoStack.length;
    drag("pointerdown", left, top);
    drag("pointermove", right, bottom);
    drag("pointerup", right, bottom);

    await expect
      .poll(() => useEphemeralStore.getState().selectedCrossovers)
      .toEqual(expectedCrossovers);
    await expect.poll(allLinesSelected).toBe(true);
    expect(history.store.getState().undoStack).toHaveLength(before + 1);
    history.undo();
    expect(useEphemeralStore.getState().selectedCrossovers.size).toBe(0);
    await expect.poll(allLinesSelected).toBe(false);
    history.redo();
    expect(useEphemeralStore.getState().selectedCrossovers).toEqual(expectedCrossovers);
    await expect.poll(allLinesSelected).toBe(true);
    await component.getByRole("button", { name: "Deselect all", exact: true }).click();
    expect(history.store.getState().undoStack).toHaveLength(before + 2);
    history.undo();
    expect(useEphemeralStore.getState().selectedCrossovers).toEqual(expectedCrossovers);
  });
  test.each(["undo", "redo"] as const)(
    "%s during a 2D marquee prevents selection on release",
    async (direction) => {
      const design = convertCadnano(parseCadnano(honeycombSimple));
      const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
      openProject(store);
      const orientations: ReadonlySet<SliceOrientation> = new Set(["vertical", "up_right"]);
      const strandTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);
      useEphemeralStore.setState({
        visibleSliceOrientations: orientations,
        visibleStrandTypes: strandTypes,
        selectedSlices: new Set(
          visibleSlices(computeSlices(design), orientations, strandTypes).map(
            (slice) => slice.index,
          ),
        ),
      });
      const history = getProjectHistory(store);
      setProjectName(store, "Edited");
      if (direction === "redo") history.undo();
      vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
      const component = await render(
        <ProjectContext.Provider value={store}>
          <TopBar />
          <TwoDView />
        </ProjectContext.Provider>,
      );
      // the canvas mounts once the view has measured its width
      await expect.poll(() => component.container.querySelector("canvas")).not.toBeNull();
      const canvas = component.container.querySelector("canvas")!;
      const { left, top, right, bottom } = canvas.getBoundingClientRect();
      const drag = (type: string, x: number, y: number) =>
        canvas.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, shiftKey: true, bubbles: true }),
        );
      drag("pointerdown", left, top);
      drag("pointermove", right, bottom);
      canvas.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: direction === "undo" ? "z" : "y",
          ctrlKey: true,
          bubbles: true,
        }),
      );
      const afterShortcut = history.store.getState();
      expect(store.store.getState().project.name).toBe(direction === "undo" ? "Project" : "Edited");
      drag("pointermove", right, bottom);
      drag("pointerup", right, bottom);
      canvas.dispatchEvent(
        new MouseEvent("click", { clientX: right, clientY: bottom, bubbles: true }),
      );
      expect(useEphemeralStore.getState().selectedCrossovers.size).toBe(0);
      expect(history.store.getState()).toBe(afterShortcut);
      drag("pointerdown", left, top);
      drag("pointermove", right, bottom);
      drag("pointerup", right, bottom);
      await expect
        .poll(() => useEphemeralStore.getState().selectedCrossovers.size)
        .toBeGreaterThan(0);
    },
  );

  test("regrouped crossovers deselect within the slice change and survive undo", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    openProject(store);
    const orientations: ReadonlySet<SliceOrientation> = new Set(["vertical", "up_right"]);
    const strandTypes: ReadonlySet<StrandType> = new Set(["scaffold", "staple"]);
    const slices = visibleSlices(computeSlices(design), orientations, strandTypes);
    const first = slices[0];
    const picked = new Set(first.crossovers.map((ref) => ref.crossoverId));
    useEphemeralStore.setState({
      visibleSliceOrientations: orientations,
      visibleStrandTypes: strandTypes,
      selectedSlices: new Set([first.index]),
    });
    await render(
      <ProjectContext.Provider value={store}>
        <TwoDView />
      </ProjectContext.Provider>,
    );
    const history = getProjectHistory(store);
    useEphemeralStore.setState({ selectedCrossovers: picked });
    const before = history.store.getState().undoStack.length;

    // more slices join the same helix pairs, so the 2D view drops the regrouped crossovers
    useEphemeralStore.setState({
      selectedSlices: new Set(slices.map((s: Slice) => s.index)),
    });
    await expect.poll(() => useEphemeralStore.getState().selectedCrossovers.size).toBe(0);
    expect(history.store.getState().undoStack).toHaveLength(before + 1);

    history.undo();
    // give the view time to re-render; it must leave the restored selection alone
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(useEphemeralStore.getState().selectedSlices).toEqual(new Set([first.index]));
    expect(useEphemeralStore.getState().selectedCrossovers).toEqual(picked);
    expect(history.store.getState().redoStack).toHaveLength(1);

    history.redo();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(useEphemeralStore.getState().selectedSlices.size).toBe(slices.length);
    expect(useEphemeralStore.getState().selectedCrossovers.size).toBe(0);
  });

  test("canvas resizes as 2D view resizes", async () => {
    const design = convertCadnano(parseCadnano(honeycombSimple));
    const store = await openProjectStore(await createProjectStore({ name: "Project", design }));
    const component = await render(
      <ProjectContext.Provider value={store}>
        <div style={{ width: 400 }}>
          <TwoDView />
        </div>
      </ProjectContext.Provider>,
    );
    const wrapper = component.container.querySelector("div")!;
    const canvasSize = () => {
      const canvas = wrapper.querySelector("canvas");
      return canvas?.getBoundingClientRect();
    };

    await expect.poll(() => canvasSize()?.width ?? 0).toBe(400);
    // square
    expect(canvasSize()!.height).toBe(400);

    wrapper.style.width = "600px";
    await expect.poll(() => canvasSize()?.width).toBe(600);
    expect(canvasSize()!.height).toBe(600);

    wrapper.style.width = "300px";
    await expect.poll(() => canvasSize()?.width).toBe(300);
    expect(canvasSize()!.height).toBe(300);
  });
});
