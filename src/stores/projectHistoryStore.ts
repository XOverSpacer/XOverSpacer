import { useStore } from "zustand";
import { shallow } from "zustand/shallow";
import { createStore } from "zustand/vanilla";

import { type EphemeralState, useEphemeralStore } from "./ephemeralStore";
import {
  type ProjectHistoryEntry,
  type ProjectStore,
  type ROStore,
  useShallowProjectStore,
} from "./persistentProjectStore";

///////////////////////////////
// general helpers
///////////////////////////////

const HISTORY_LIMIT = 1000;

export type SelectionSnapshot = Pick<
  EphemeralState,
  "selectedSlices" | "selectedCrossovers" | "visibleSliceOrientations" | "visibleStrandTypes"
>;

export type HistoryEntry =
  | { kind: "project"; description: string; entry: ProjectHistoryEntry } // modifies the project itself
  | { kind: "selection"; description: string; before: SelectionSnapshot; after: SelectionSnapshot }; // modifies selection

function snapshot(state: EphemeralState): SelectionSnapshot {
  return {
    selectedSlices: new Set(state.selectedSlices),
    selectedCrossovers: new Set(state.selectedCrossovers),
    visibleSliceOrientations: new Set(state.visibleSliceOrientations),
    visibleStrandTypes: new Set(state.visibleStrandTypes),
  };
}

function equalSelection(a: SelectionSnapshot, b: SelectionSnapshot) {
  return (
    shallow(a.selectedSlices, b.selectedSlices) &&
    shallow(a.selectedCrossovers, b.selectedCrossovers) &&
    shallow(a.visibleSliceOrientations, b.visibleSliceOrientations) &&
    shallow(a.visibleStrandTypes, b.visibleStrandTypes)
  );
}

function selectionDescription(before: SelectionSnapshot, after: SelectionSnapshot) {
  if (!shallow(before.visibleSliceOrientations, after.visibleSliceOrientations)) {
    return "change slice orientations";
  }

  if (!shallow(before.visibleStrandTypes, after.visibleStrandTypes)) {
    return "change strand visibility";
  }

  const slices = !shallow(before.selectedSlices, after.selectedSlices);
  const previous = slices ? before.selectedSlices : before.selectedCrossovers;
  const next = slices ? after.selectedSlices : after.selectedCrossovers;

  const deselecting = [...next].every((value) => previous.has(value));
  return `${deselecting ? "deselect" : "select"} ${slices ? "slices" : "crossovers"}`;
}

// converts PersistentStore native ProjectHIstoryEntry to HistoryEntry for this interface
function persistentEntry(entry: ProjectHistoryEntry): HistoryEntry {
  return { kind: "project", description: entry.description, entry };
}

///////////////////////////////
// history for project
///////////////////////////////

export interface HistoryState {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
}

export interface SelectionGesture {
  commit: () => void;
  cancel: () => void;
}

export interface ProjectHistory {
  // unified undo and redo stacks, for descriptions and disabled states
  store: ROStore<HistoryState>;

  // undo/redo functions
  undo: () => void;
  redo: () => void;

  // groups live selection updates into one entry
  beginGesture: (cancel: () => void) => SelectionGesture;

  // applies a selection change that follows from the previous change
  // e.g. 2d view grouping up crossovers AS A RESULT of changing views
  applyDerivedSelection: (patch: Partial<SelectionSnapshot>) => void;
  dispose: () => void;
}

export function createProjectHistory(project: ProjectStore): ProjectHistory {
  const initial = project.store.getState();
  const store = createStore<HistoryState>(() => ({
    undoStack: initial.undoStack.map(persistentEntry),
    redoStack: initial.redoStack.map(persistentEntry),
  }));

  let replaying = false;
  let disposed = false;
  let gesture: { before: SelectionSnapshot; cancel: () => void } | undefined;
  // true while the current selection was put in place by undo, redo or a cancelled gesture
  let restored = false;

  function withoutRecording(action: () => void) {
    const previous = replaying;
    replaying = true;

    try {
      action();
    } finally {
      replaying = previous;
    }
  }

  function record(entry: HistoryEntry) {
    restored = false;
    withoutRecording(project.clearRedoHistory);

    store.setState((state) => ({
      undoStack: [...state.undoStack.slice(1 - HISTORY_LIMIT), entry],
      redoStack: [],
    }));
  }

  function recordSelection(before: SelectionSnapshot, after: SelectionSnapshot) {
    if (!equalSelection(before, after)) {
      record({
        kind: "selection",
        description: selectionDescription(before, after),
        before,
        after,
      });
    }
  }

  function cancelGesture() {
    const pending = gesture;
    if (!pending) return;

    gesture = undefined;
    restored = true;

    withoutRecording(() => {
      // stop pointer handlers before restoring state, so a late release cannot commit it again.
      pending.cancel();
      if (useEphemeralStore.getState().currentProject === project) {
        useEphemeralStore.setState(pending.before);
      }
    });
  }

  const unsubscribeSelection = useEphemeralStore.subscribe((next, previous) => {
    if (
      replaying ||
      gesture ||
      next.currentProject !== project ||
      previous.currentProject !== project ||
      equalSelection(previous, next)
    )
      return;
    recordSelection(snapshot(previous), snapshot(next));
  });

  const unsubscribeProject = project.store.subscribe((next, previous) => {
    if (
      replaying ||
      (next.undoStack === previous.undoStack && next.redoStack === previous.redoStack)
    ) {
      return;
    }

    const available = new Set([...next.undoStack, ...next.redoStack]);
    const keep = (entry: HistoryEntry) => entry.kind === "selection" || available.has(entry.entry);
    store.setState((state) => ({
      undoStack: state.undoStack.filter(keep),
      redoStack: state.redoStack.filter(keep),
    }));

    const top = next.undoStack.at(-1);
    if (top && !previous.undoStack.includes(top) && !previous.redoStack.includes(top)) {
      cancelGesture();
      record(persistentEntry(top));
    }
  });

  function travel(direction: "undo" | "redo") {
    if (disposed || project.isClosed()) {
      return;
    }
    cancelGesture();

    const { undoStack, redoStack } = store.getState();
    const source = direction === "undo" ? undoStack : redoStack;
    const entry = source.at(-1);

    if (!entry) return;

    restored = true;
    withoutRecording(() => {
      if (entry.kind === "project") {
        project[direction]();
      } else {
        useEphemeralStore.setState(direction === "undo" ? entry.before : entry.after);
      }
    });

    store.setState(
      direction === "undo"
        ? { undoStack: undoStack.slice(0, -1), redoStack: [...redoStack, entry] }
        : { undoStack: [...undoStack, entry], redoStack: redoStack.slice(0, -1) },
    );
  }

  return {
    store,
    undo: () => travel("undo"),
    redo: () => travel("redo"),
    beginGesture: (cancel: () => void) => {
      if (disposed || project.isClosed()) {
        return { commit() {}, cancel() {} };
      }
      cancelGesture();
      const pending = { before: snapshot(useEphemeralStore.getState()), cancel };

      gesture = pending;
      restored = false;

      return {
        commit() {
          if (gesture !== pending) return;
          gesture = undefined;
          recordSelection(pending.before, snapshot(useEphemeralStore.getState()));
        },
        cancel() {
          if (gesture === pending) cancelGesture();
        },
      };
    },
    applyDerivedSelection(patch: Partial<SelectionSnapshot>) {
      if (disposed || project.isClosed() || restored) {
        return;
      }
      if (useEphemeralStore.getState().currentProject !== project) {
        return;
      }
      if (gesture) {
        useEphemeralStore.setState(patch);
        return;
      }

      const before = snapshot(useEphemeralStore.getState());
      withoutRecording(() => useEphemeralStore.setState(patch));

      const after = snapshot(useEphemeralStore.getState());
      if (equalSelection(before, after)) return;

      const { undoStack } = store.getState();
      const cause = undoStack.at(-1);

      if (cause?.kind !== "selection") {
        recordSelection(before, after);
      } else if (equalSelection(cause.before, after)) {
        store.setState({ undoStack: undoStack.slice(0, -1) });
      } else {
        const description = selectionDescription(cause.before, after);
        store.setState({
          undoStack: [...undoStack.slice(0, -1), { ...cause, after, description }],
        });
      }
    },
    dispose() {
      disposed = true;
      cancelGesture();
      unsubscribeSelection();
      unsubscribeProject();
    },
  };
}

///////////////////////////////
// HANDLING PROJECT LEVEL
///////////////////////////////
const histories = new WeakMap<ProjectStore, ProjectHistory>();

export function getProjectHistory(project: ProjectStore) {
  let history = histories.get(project);
  if (!history) {
    history = createProjectHistory(project);
    histories.set(project, history);
  }
  return history;
}

export function disposeProjectHistory(project: ProjectStore) {
  histories.get(project)?.dispose();
  histories.delete(project);
}

// registers history to current project
useEphemeralStore.subscribe((next, previous) => {
  if (next.currentProject === previous.currentProject) return;
  if (previous.currentProject) disposeProjectHistory(previous.currentProject);
  if (next.currentProject) getProjectHistory(next.currentProject);
});

export function useProjectHistory() {
  return getProjectHistory(useShallowProjectStore());
}

export function useHistoryDescription(direction: "undo" | "redo") {
  return useStore(
    useProjectHistory().store,
    (state) => state[`${direction}Stack`].at(-1)?.description,
  );
}
