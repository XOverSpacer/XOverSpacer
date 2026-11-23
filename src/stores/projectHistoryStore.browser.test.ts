import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { setProjectName } from "@/backend/project";

import { openProject, resetEphemeralStore, useEphemeralStore } from "./ephemeralStore";
import { createProjectStore, openProjectStore, type ProjectStore } from "./persistentProjectStore";
import { getProjectHistory, type ProjectHistory } from "./projectHistoryStore";

let project: ProjectStore;
let history: ProjectHistory;
const slices = (...ids: number[]) => useEphemeralStore.setState({ selectedSlices: new Set(ids) });
const crossovers = (...ids: number[]) =>
  useEphemeralStore.setState({ selectedCrossovers: new Set(ids) });
const selection = () => useEphemeralStore.getState();

beforeEach(async () => {
  project = await openProjectStore(
    await createProjectStore({
      name: "Original",
      design: { lattice: "square", helices: [], strands: [], insertions: [], deletions: [] },
    }),
  );
  openProject(project);
  history = getProjectHistory(project);
});

afterEach(async () => {
  resetEphemeralStore();
  await project.close();
});

describe("unified project history", () => {
  test("replays selections and persistent edits chronologically", () => {
    slices(1, 2);
    crossovers(10, 20);
    setProjectName(project, "Edited");
    useEphemeralStore.setState({ selectedSlices: new Set([1]), selectedCrossovers: new Set([10]) });
    expect(history.store.getState().undoStack).toHaveLength(4);
    history.undo();
    expect(selection().selectedSlices).toEqual(new Set([1, 2]));
    expect(selection().selectedCrossovers).toEqual(new Set([10, 20]));
    history.undo();
    expect(project.store.getState().project.name).toBe("Original");
    history.undo();
    expect(selection().selectedCrossovers.size).toBe(0);
    history.undo();
    expect(selection().selectedSlices.size).toBe(0);
    for (let i = 0; i < 4; i++) history.redo();
    expect(project.store.getState().project.name).toBe("Edited");
    expect(selection().selectedSlices).toEqual(new Set([1]));
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
  });

  test("bulk selection, deselection, and membership no-ops", () => {
    crossovers(1, 2, 3);
    crossovers(3, 2, 1);
    expect(history.store.getState().undoStack).toHaveLength(1);
    crossovers();
    expect(history.store.getState().undoStack).toHaveLength(2);
    history.undo();
    expect(selection().selectedCrossovers).toEqual(new Set([1, 2, 3]));
    history.undo();
    expect(selection().selectedCrossovers.size).toBe(0);
    history.redo();
    history.redo();
    expect(selection().selectedCrossovers.size).toBe(0);
  });

  test("orientation changes and pruned selections restore atomically", () => {
    useEphemeralStore.setState({
      visibleSliceOrientations: new Set(["horizontal", "vertical"]),
      selectedSlices: new Set([1, 2]),
      selectedCrossovers: new Set([10, 20]),
    });
    useEphemeralStore.setState({
      visibleSliceOrientations: new Set(["horizontal"]),
      selectedSlices: new Set([1]),
      selectedCrossovers: new Set([10]),
    });
    history.undo();
    expect(selection().visibleSliceOrientations).toEqual(new Set(["horizontal", "vertical"]));
    expect(selection().selectedSlices).toEqual(new Set([1, 2]));
    expect(selection().selectedCrossovers).toEqual(new Set([10, 20]));
    history.redo();
    expect(selection().visibleSliceOrientations).toEqual(new Set(["horizontal"]));
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
  });

  test.each(["selection", "project"])("a new %s change clears both redo branches", (kind) => {
    slices(1);
    setProjectName(project, "Edited");
    history.undo();
    history.undo();
    if (kind === "selection") crossovers(10);
    else setProjectName(project, "Another edit");
    expect(history.store.getState().redoStack).toHaveLength(0);
    expect(project.store.getState().redoStack).toHaveLength(0);
    history.redo();
    expect(project.store.getState().project.name).toBe(
      kind === "selection" ? "Original" : "Another edit",
    );
  });

  test("selection replay does not change persistence metadata", async () => {
    await expect.poll(() => project.store.getState().persistenceState).toBe("saved");
    const before = project.store.getState();
    slices(1, 2);
    history.undo();
    history.redo();
    expect(project.store.getState()).toBe(before);
  });

  test("groups marquee previews and ignores duplicate or stale commits", () => {
    const gesture = history.beginGesture(vi.fn());
    slices(1);
    slices(1, 2);
    slices(1, 2, 3);
    expect(history.store.getState().undoStack).toHaveLength(0);
    gesture.commit();
    gesture.commit();
    expect(history.store.getState().undoStack).toHaveLength(1);
    history.undo();
    expect(selection().selectedSlices.size).toBe(0);
    history.redo();
    expect(selection().selectedSlices).toEqual(new Set([1, 2, 3]));
  });

  test("unchanged and cancelled gestures preserve redo", () => {
    setProjectName(project, "Edited");
    history.undo();
    const unchanged = history.beginGesture(vi.fn());
    slices(1);
    slices();
    unchanged.commit();
    const cancel = vi.fn();
    const cancelled = history.beginGesture(cancel);
    slices(2);
    cancelled.cancel();
    cancelled.commit();
    expect(cancel).toHaveBeenCalledOnce();
    expect(selection().selectedSlices.size).toBe(0);
    expect(history.store.getState().undoStack).toHaveLength(0);
    expect(history.store.getState().redoStack).toHaveLength(1);
    expect(project.store.getState().redoStack).toHaveLength(1);
  });

  test.each(["undo", "redo"] as const)("%s cancels a marquee before travelling", (direction) => {
    slices(1);
    setProjectName(project, "Edited");
    if (direction === "redo") history.undo();
    const cancel = vi.fn(() => expect(selection().selectedSlices).toEqual(new Set([1, 2])));
    const gesture = history.beginGesture(cancel);
    slices(1, 2);
    history[direction]();
    expect(cancel).toHaveBeenCalledOnce();
    expect(selection().selectedSlices).toEqual(new Set([1]));
    expect(project.store.getState().project.name).toBe(
      direction === "undo" ? "Original" : "Edited",
    );
    gesture.commit();
    gesture.cancel();
    expect(cancel).toHaveBeenCalledOnce();
    expect(history.store.getState().undoStack).toHaveLength(direction === "undo" ? 1 : 2);
    history.undo();
    expect(project.store.getState().project.name).toBe("Original");
  });

  test.each(["undo", "redo"] as const)(
    "%s cancels a marquee even with empty history",
    (direction) => {
      const cancel = vi.fn();
      const gesture = history.beginGesture(cancel);
      slices(1, 2);
      history[direction]();
      gesture.commit();
      expect(cancel).toHaveBeenCalledOnce();
      expect(selection().selectedSlices.size).toBe(0);
      expect(history.store.getState().undoStack).toHaveLength(0);
      expect(history.store.getState().redoStack).toHaveLength(0);
    },
  );

  test("new gestures cancel previous transactions", () => {
    const first = history.beginGesture(vi.fn());
    slices(1);
    const second = history.beginGesture(vi.fn());
    first.commit();
    slices(2);
    second.commit();
    history.undo();
    expect(selection().selectedSlices.size).toBe(0);
  });

  test("switching projects cancels previews without leaking selections or subscriptions", async () => {
    slices(1);
    const cancel = vi.fn();
    history.beginGesture(cancel);
    slices(1, 2);
    const other = await openProjectStore(
      await createProjectStore({
        ...project.store.getState().project,
        name: "Other",
      }),
    );
    try {
      openProject(other);
      expect(cancel).toHaveBeenCalledOnce();
      expect(selection().selectedSlices.size).toBe(0);
      const previousHistory = history.store.getState();
      const otherHistory = getProjectHistory(other);
      crossovers(10);
      expect(otherHistory.store.getState().undoStack).toHaveLength(1);
      history.undo();
      history.redo();
      expect(selection().selectedCrossovers).toEqual(new Set([10]));
      expect(selection().selectedSlices.size).toBe(0);
      expect(history.store.getState()).toBe(previousHistory);
      otherHistory.undo();
      expect(selection().selectedCrossovers.size).toBe(0);
      openProject(project);
      expect(getProjectHistory(project).store.getState().undoStack).toHaveLength(0);
      expect(selection().selectedSlices.size).toBe(0);
    } finally {
      await other.close();
    }
  });

  test("history is bounded and expired persistent entries are removed", () => {
    for (let i = 0; i < 1001; i++) {
      setProjectName(project, `Project ${i}`);
      slices(i);
    }
    expect(history.store.getState().undoStack).toHaveLength(1000);
    for (let i = 0; i < 1000; i++) history.undo();
    expect(project.store.getState().project.name).toBe("Project 500");
    expect(history.store.getState().undoStack).toHaveLength(0);
  });

  test("reset cancels gestures, removes subscriptions, and seeds persistent history on reopen", () => {
    setProjectName(project, "Edited");
    slices(1);
    const cancel = vi.fn();
    history.beginGesture(cancel);
    slices(2);
    resetEphemeralStore();
    expect(cancel).toHaveBeenCalledOnce();
    expect(selection().selectedSlices.size).toBe(0);
    const previous = history.store.getState();
    slices(3);
    setProjectName(project, "Later");
    expect(history.store.getState()).toBe(previous);
    openProject(project);
    const reopened = getProjectHistory(project);
    expect(reopened).not.toBe(history);
    expect(reopened.store.getState().undoStack).toHaveLength(2);
    expect(selection().selectedSlices.size).toBe(0);
    reopened.undo();
    expect(project.store.getState().project.name).toBe("Edited");
  });

  test("strand visibility changes and pruned selections restore atomically", () => {
    useEphemeralStore.setState({
      visibleStrandTypes: new Set(["scaffold", "staple"]),
    });
    slices(1, 2);
    const entries = history.store.getState().undoStack.length;
    useEphemeralStore.setState({
      visibleStrandTypes: new Set(["scaffold"]),
      selectedSlices: new Set([1]),
    });
    expect(history.store.getState().undoStack).toHaveLength(entries + 1);
    expect(history.store.getState().undoStack.at(-1)?.description).toBe("change strand visibility");
    history.undo();
    expect(selection().visibleStrandTypes).toEqual(new Set(["scaffold", "staple"]));
    expect(selection().selectedSlices).toEqual(new Set([1, 2]));
    history.redo();
    expect(selection().visibleStrandTypes).toEqual(new Set(["scaffold"]));
    expect(selection().selectedSlices).toEqual(new Set([1]));
  });

  test("derived selection changes join the entry that caused them", () => {
    slices(1);
    crossovers(10);
    slices(1, 2);
    const entries = history.store.getState().undoStack.length;
    history.applyDerivedSelection({ selectedCrossovers: new Set() });
    expect(selection().selectedCrossovers.size).toBe(0);
    expect(history.store.getState().undoStack).toHaveLength(entries);
    history.undo();
    expect(selection().selectedSlices).toEqual(new Set([1]));
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
    history.redo();
    expect(selection().selectedSlices).toEqual(new Set([1, 2]));
    expect(selection().selectedCrossovers.size).toBe(0);
  });

  test("derived selection changes are skipped after undo, redo and cancelled gestures", () => {
    slices(1);
    crossovers(10);
    slices(1, 2);
    history.undo();
    const restored = history.store.getState();
    history.applyDerivedSelection({ selectedCrossovers: new Set() });
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
    expect(history.store.getState()).toBe(restored);
    history.redo();
    history.applyDerivedSelection({ selectedCrossovers: new Set() });
    expect(selection().selectedCrossovers).toEqual(new Set([10]));

    const gesture = history.beginGesture(() => {});
    slices(1, 2, 3);
    gesture.cancel();
    const cancelled = history.store.getState();
    history.applyDerivedSelection({ selectedCrossovers: new Set() });
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
    expect(history.store.getState()).toBe(cancelled);
  });

  test("derived selection changes inside a gesture commit with it", () => {
    slices(1);
    crossovers(10);
    const entries = history.store.getState().undoStack.length;
    const gesture = history.beginGesture(() => {});
    slices(1, 2);
    history.applyDerivedSelection({ selectedCrossovers: new Set() });
    gesture.commit();
    expect(history.store.getState().undoStack).toHaveLength(entries + 1);
    history.undo();
    expect(selection().selectedSlices).toEqual(new Set([1]));
    expect(selection().selectedCrossovers).toEqual(new Set([10]));
  });
});
