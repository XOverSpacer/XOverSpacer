import { Dexie, type EntityTable } from "dexie";
import {
  applyPatches,
  enablePatches,
  produceWithPatches,
  freeze,
  type Draft,
  type Patch,
} from "immer";
import { createContext, useContext } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";

import type { Project } from "@/backend/project";

const UNDO_LIMIT = 1000;

enablePatches();
export type ProjectHistoryEntry = {
  description: string;
  patches: Patch[];
  inversePatches: Patch[];
};
type Recipe = (draft: Draft<Project>) => void;

export type PersistenceState = "saved" | "saving" | "failed";
export type State = {
  readonly projectId: string;
  project: Project;
  version: number;
  savedVersion: number;
  savedEditTimestamp: Date;
  persistenceState: PersistenceState;
  undoStack: ProjectHistoryEntry[];
  redoStack: ProjectHistoryEntry[];
};
type DbState = Omit<State, "persistenceState" | "savedVersion" | "undoStack" | "redoStack">;

export type ROStore<T> = Readonly<Pick<StoreApi<T>, "getState" | "subscribe" | "getInitialState">>;
export type ProjectStore = {
  readonly store: ROStore<State>;
  readonly update: (recipe: Recipe, description: string, storeInHistory?: boolean) => void;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly clearRedoHistory: () => void;
  readonly isClosed: () => boolean;
  readonly close: () => Promise<void>;
};

export class ProjectInUseError extends Error {}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const db = new Dexie("ProjectsDb") as Dexie & { projects: EntityTable<DbState, "projectId"> };
db.version(1).stores({
  // projectId as primary key, non-autoincrement
  // index on project.name and savedEditTimestamp
  projects: "projectId, project.name, savedEditTimestamp",
});

db.version(2).stores({
  projects:
    "projectId, project.name, savedEditTimestamp, [savedEditTimestamp+project.name+projectId]",
});

const openStores = new Map<string, ProjectStore>();
const openingStorePromises = new Map<string, Promise<ProjectStore>>();
const deletingStorePromises = new Map<string, Promise<void>>();
const projectLockName = (projectId: string) => `x-over-spacer:project:${projectId}`;

export async function createProjectStore(init: Project): Promise<string> {
  const projectId = crypto.randomUUID();

  await db.projects.add({
    projectId,
    project: init,
    version: 0,
    savedEditTimestamp: new Date(),
  });

  return projectId;
}

export async function openProjectStore(projectId: string): Promise<ProjectStore> {
  if (deletingStorePromises.has(projectId)) {
    throw new Error(`Can't open project ${projectId} while it is being deleted`);
  }

  const existing = openStores.get(projectId);
  if (existing !== undefined && !existing.isClosed()) {
    return existing;
  }

  const pending = openingStorePromises.get(projectId);
  if (pending !== undefined) {
    return pending;
  }

  const promise = Promise.resolve(existing?.close())
    .then(() => openLockedProjectStore(projectId))
    .finally(() => openingStorePromises.delete(projectId));
  openingStorePromises.set(projectId, promise);

  return promise;
}

function openLockedProjectStore(projectId: string): Promise<ProjectStore> {
  const opened = Promise.withResolvers<ProjectStore>();
  const release = Promise.withResolvers<void>();

  const ownership: Promise<void> = navigator.locks.request(
    projectLockName(projectId),
    { ifAvailable: true },
    async (lock) => {
      if (lock === null) {
        throw new ProjectInUseError("This project is currently open in another tab");
      }

      const store = await doOpenProjectStore(projectId, async () => {
        release.resolve();
        await ownership;
      });
      openStores.set(projectId, store);
      opened.resolve(store);
      await release.promise;
    },
  );
  void ownership.catch(opened.reject);

  return opened.promise;
}

export function deleteProjectStore(projectId: string): Promise<void> {
  const pending = deletingStorePromises.get(projectId);
  if (pending !== undefined) {
    return pending;
  }

  const deletePromise = (async () => {
    const store = openStores.get(projectId) ?? (await openingStorePromises.get(projectId));
    await store?.close();
    await navigator.locks.request(
      projectLockName(projectId),
      { ifAvailable: true },
      async (lock) => {
        if (lock === null) {
          throw new ProjectInUseError("This project is currently open in another tab");
        }
        await db.projects.delete(projectId);
      },
    );
  })().finally(() => deletingStorePromises.delete(projectId));
  deletingStorePromises.set(projectId, deletePromise);
  return deletePromise;
}

// Applies a recipe to the state and returns an updated project and undo/redo stacks
function produceWithHistory(
  state: State,
  recipe: Recipe,
  description: string,
  storeInHistory: boolean,
) {
  const [project, patches, inversePatches] = produceWithPatches(state.project, recipe);
  return {
    project,
    ...(patches.length > 0 && storeInHistory
      ? {
          undoStack: [
            ...state.undoStack.slice(1 - UNDO_LIMIT),
            { description, patches, inversePatches },
          ],
          redoStack: [],
        }
      : {}),
  };
}

async function doOpenProjectStore(
  projectId: string,
  releaseLock: () => Promise<void>,
): Promise<ProjectStore> {
  const initDbState = await db.projects.get(projectId);
  if (initDbState === undefined) {
    throw new Error(`Opening project ${projectId} failed: does not exist`);
  }

  void navigator.storage.persist().catch((e) => {
    console.warn("Failed to switch storage to persistent mode: ", e);
  });

  const internalStore = createStore<State>()(() => ({
    projectId,
    project: freeze(initDbState.project, true),
    version: initDbState.version,
    savedVersion: initDbState.version,
    savedEditTimestamp: initDbState.savedEditTimestamp,
    persistenceState: "saved",
    undoStack: [],
    redoStack: [],
  }));
  let closePromise: Promise<void> | null = null;
  const pendingSaves = new Set<Promise<void>>();
  const isClosed = () => closePromise !== null;

  const warnBeforeUnload = (event: BeforeUnloadEvent) => {
    if (internalStore.getState().persistenceState === "saved") {
      return;
    }
    event.preventDefault();
  };

  // For use inside of backend data modification methods.
  // Should not be used directly by components!!
  function update(recipe: Recipe, description: string, storeInHistory: boolean = true) {
    if (isClosed()) {
      return;
    }

    // generate a new immutable version of the state + patches for undo/redo
    const current = internalStore.getState();
    const next = produceWithHistory(current, recipe, description, storeInHistory);

    if (isClosed() || next.project === current.project) {
      return;
    }

    window.addEventListener("beforeunload", warnBeforeUnload);

    const nextVersion = internalStore.getState().version + 1;
    const updateTimestamp = new Date();

    // asynchronously write the change to the db
    const save: Promise<void> = db.projects
      .put({
        projectId,
        project: next.project,
        version: nextVersion,
        savedEditTimestamp: updateTimestamp,
      })
      .then(() => {
        const stateDiff: Partial<State> = {
          savedVersion: nextVersion,
          savedEditTimestamp: updateTimestamp,
        };
        if (internalStore.getState().version === nextVersion) {
          stateDiff.persistenceState = "saved";
          window.removeEventListener("beforeunload", warnBeforeUnload);
        }
        internalStore.setState(stateDiff);
      })
      .catch((e) => {
        console.error(`Saving project ${projectId} failed: ${e.toString()}`);
        internalStore.setState({
          persistenceState: "failed",
        });
      })
      .finally(() => pendingSaves.delete(save));
    pendingSaves.add(save);

    // synchronously publish the change to subscribers
    internalStore.setState({
      ...next,
      version: nextVersion,
      persistenceState: "saving",
    });
  }

  function undo() {
    if (isClosed()) {
      return;
    }
    const { undoStack, redoStack } = internalStore.getState();
    const entry = undoStack.at(-1);
    if (entry === undefined) {
      return;
    }

    update((draft) => applyPatches(draft, entry.inversePatches), entry.description, false);
    internalStore.setState({
      // this copying is all shallow so it's not a performance issue
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, entry],
    });
  }

  function redo() {
    if (isClosed()) {
      return;
    }
    const { undoStack, redoStack } = internalStore.getState();
    const entry = redoStack.at(-1);
    if (entry === undefined) {
      return;
    }

    update((draft) => applyPatches(draft, entry.patches), entry.description, false);
    internalStore.setState({
      undoStack: [...undoStack, entry],
      redoStack: redoStack.slice(0, -1),
    });
  }

  const roStore: ROStore<State> = {
    getState: internalStore.getState,
    subscribe: internalStore.subscribe,
    getInitialState: internalStore.getInitialState,
  };

  function close(): Promise<void> {
    if (closePromise !== null) {
      return closePromise;
    }
    closePromise = (async () => {
      await Promise.allSettled(pendingSaves);
      window.removeEventListener("beforeunload", warnBeforeUnload);
      openStores.delete(projectId);
      await releaseLock();
    })();
    return closePromise;
  }

  const clearRedoHistory = () => {
    if (isClosed()) {
      return;
    }
    if (internalStore.getState().redoStack.length > 0) {
      internalStore.setState({ redoStack: [] });
    }
  };

  return {
    store: roStore,
    update,
    undo,
    redo,
    clearRedoHistory,
    isClosed,
    close,
  };
}

export const ProjectContext = createContext<ProjectStore | null>(null);

/**
 * A React hook to use a raw ProjectStore.
 * This is shallow! A rerender will only be triggered if the project in the
 * ProjectContext is replaced, not if changes are made to a project!
 */
export function useShallowProjectStore(): ProjectStore {
  const store = useContext(ProjectContext);
  if (store === null) {
    throw new Error("Call to useProject() outside of a ProjectContext provider");
  }

  return store;
}

/**
 * A React hook that returns the selected subset of the project state.
 * This is only valid to use inside of a ProjectContext provider.
 */
export function useProject<T>(selector: (state: State) => T): T {
  const store = useShallowProjectStore();
  return useStore(store.store, selector);
}

export type ProjectListEntry = {
  id: string;
  name: string;
  savedEditTimestamp: Date;
};

// of all projects.
// We should move the basic info into a second table for faster access.
export async function listProjectStore(): Promise<ProjectListEntry[]> {
  const keys = await db.projects
    .orderBy("[savedEditTimestamp+project.name+projectId]")
    // oxlint-disable-next-line unicorn/no-array-reverse (false positive!)
    .reverse()
    .keys();

  return keys.map((key) => {
    if (
      !Array.isArray(key) ||
      !(key[0] instanceof Date) ||
      typeof key[1] !== "string" ||
      typeof key[2] !== "string"
    ) {
      throw new Error("Invalid project list index");
    }

    const [savedEditTimestamp, name, id] = key;
    return {
      id,
      name,
      savedEditTimestamp,
    };
  });
}
