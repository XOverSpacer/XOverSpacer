import squareJson from "/examples/Square-4helix-Simple.json?raw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import ambiguousJson from "@/backend/fileFormats/testData/ambiguous-honeycomb-6helix-672.json?raw";
import {
  createProjectStore,
  openProjectStore,
  ProjectInUseError,
  type ProjectStore,
} from "@/stores/persistentProjectStore";

import type { Design } from "../dna";
import { buildProjectFile } from "../export/exportProject";
import { convertCadnano, ImportError, LatticeImportError, parseCadnano } from "../fileFormats";
import {
  deleteProject,
  getProjectList,
  importProject,
  setCrossoverSpacers,
  setProjectName,
  setScaffoldSequence,
  type Project,
} from "./index";

const emptyProject: Project = {
  name: "project",
  design: {
    lattice: "square",
    helices: [],
    strands: [],
    insertions: [],
    deletions: [],
  },
};

// begin every test with a fersh slate
beforeEach(async () => {
  for (const { projectId } of await getProjectList()) {
    await deleteProject(projectId);
  }
});

describe("openProjectStore()", () => {
  test("returns the same store when called twice with the same project", async () => {
    const projectId = await createProjectStore(emptyProject);
    const first = await openProjectStore(projectId);
    const second = await openProjectStore(projectId);
    expect(second).toBe(first);
  });

  test("also returns the same store when called concurrently", async () => {
    const projectId = await createProjectStore(emptyProject);
    const stores = await Promise.all([
      openProjectStore(projectId),
      openProjectStore(projectId),
      openProjectStore(projectId),
    ]);
    expect(stores[1]).toBe(stores[0]);
    expect(stores[2]).toBe(stores[0]);
  });

  test("allows multiple different projects to be open", async () => {
    const projectId1 = await createProjectStore(emptyProject);
    const projectId2 = await createProjectStore(emptyProject);
    const first = await openProjectStore(projectId1);
    const second = await openProjectStore(projectId2);
    expect(first).not.toBe(second);
    expect(first.store.getState().projectId).toBe(projectId1);
    expect(second.store.getState().projectId).toBe(projectId2);
  });
});

describe("getProjectList()", () => {
  test("maps stored projects to list entries", async () => {
    const projectId = await createProjectStore({ ...emptyProject, name: "foo" });

    const entry = (await getProjectList()).find((p) => p.projectId === projectId);

    expect(entry?.projectName).toBe("foo");
    expect(entry?.savedEditTimestamp).toBeInstanceOf(Date);
  });
});

async function storedProject(projectId: string): Promise<Project> {
  return (await openProjectStore(projectId)).store.getState().project;
}

// a saved project file holding the square example under the given name
function savedProjectFile(name: string): string {
  return buildProjectFile({ name, design: convertCadnano(parseCadnano(squareJson)) });
}

describe("importProject()", () => {
  test("imports a caDNAno file", async () => {
    const projectId = await importProject(squareJson, "ignored.json");

    const project = await storedProject(projectId);
    expect(project.name).toBe("Square-4helix-Simple");
    expect(project.design).toEqual(convertCadnano(parseCadnano(squareJson)));
  });

  test("imports a saved project file", async () => {
    const design = convertCadnano(parseCadnano(squareJson));
    const text = buildProjectFile({ name: "Saved Project", design });

    const project = await storedProject(await importProject(text, "ignored.json"));

    expect(project).toEqual({ name: "Saved Project", design });
  });

  test("names a caDNAno file without a name after the file", async () => {
    const { name: _, ...unnamed } = JSON.parse(squareJson);

    const projectId = await importProject(JSON.stringify(unnamed), "My Design.json");

    expect((await storedProject(projectId)).name).toBe("My Design");
  });

  test("uses the chosen lattice for an ambiguous caDNAno file", async () => {
    await expect(importProject(ambiguousJson, "ambiguous.json")).rejects.toThrow(
      LatticeImportError,
    );
    expect(await getProjectList()).toEqual([]);

    const projectId = await importProject(ambiguousJson, "ambiguous.json", "honeycomb");

    expect((await storedProject(projectId)).design.lattice).toBe("honeycomb");
  });

  test("numbers duplicate names", async () => {
    const text = savedProjectFile("Dup");

    const ids = [await importProject(text), await importProject(text), await importProject(text)];

    const names = await Promise.all(ids.map(async (id) => (await storedProject(id)).name));
    expect(names).toEqual(["Dup", "Dup (1)", "Dup (2)"]);
  });

  test("bumps the number of an already numbered duplicate", async () => {
    await importProject(savedProjectFile("Dup"));
    await importProject(savedProjectFile("Dup (1)"));

    const projectId = await importProject(savedProjectFile("Dup (1)"));

    expect((await storedProject(projectId)).name).toBe("Dup (2)");
  });

  test("rejects malformed JSON without creating a project", async () => {
    await expect(importProject("{ not json", "broken.json")).rejects.toThrow(ImportError);
    expect(await getProjectList()).toEqual([]);
  });
});

describe("deleteProject()", () => {
  test("works on an unopened project", async () => {
    const projectId = await createProjectStore(emptyProject);
    await deleteProject(projectId);

    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(false);
    await expect(openProjectStore(projectId)).rejects.toThrow();
  });

  test("works on an open project", async () => {
    const projectId = await createProjectStore(emptyProject);
    await openProjectStore(projectId);

    await deleteProject(projectId);

    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(false);
  });
});

// simulates another tab holding the project's lock; returns a function that releases it
async function holdLockElsewhere(projectId: string) {
  const acquired = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const held = navigator.locks.request(`x-over-spacer:project:${projectId}`, async () => {
    acquired.resolve();
    await release.promise;
  });
  await acquired.promise;
  return async () => {
    release.resolve();
    await held;
  };
}

describe("project locking", () => {
  test("opening a project locked by another tab fails with ProjectInUseError", async () => {
    const projectId = await createProjectStore(emptyProject);
    const release = await holdLockElsewhere(projectId);
    try {
      await expect(openProjectStore(projectId)).rejects.toBeInstanceOf(ProjectInUseError);
    } finally {
      await release();
    }

    // can be opened once the other tab lets go
    const store = await openProjectStore(projectId);
    expect(store.isClosed()).toBe(false);
  });

  test("deleting a project locked by another tab fails and keeps the project", async () => {
    const projectId = await createProjectStore(emptyProject);
    const release = await holdLockElsewhere(projectId);
    try {
      await expect(deleteProject(projectId)).rejects.toBeInstanceOf(ProjectInUseError);
    } finally {
      await release();
    }

    expect((await getProjectList()).some((p) => p.projectId === projectId)).toBe(true);
  });

  test("closing a store releases the lock so it can be reopened", async () => {
    const projectId = await createProjectStore(emptyProject);
    const first = await openProjectStore(projectId);
    await first.close();

    const second = await openProjectStore(projectId);
    expect(second).not.toBe(first);
    expect(second.isClosed()).toBe(false);
  });

  test("a closed store ignores updates, undo and redo", async () => {
    const store = await openProjectStore(await createProjectStore(emptyProject));
    setProjectName(store, "before close");
    await store.close();
    const state = store.store.getState();

    expect(store.isClosed()).toBe(true);
    expect(() => setProjectName(store, "after close")).not.toThrow();
    store.undo();
    store.redo();
    expect(store.store.getState()).toBe(state);
  });
});

test("setProjectName() changes are reflected in the project store", async () => {
  const projectId = await createProjectStore(emptyProject);
  const store = await openProjectStore(projectId);
  setProjectName(store, "new name");
  expect(store.store.getState().project.name).toEqual("new name");
});

test("setProjectName() succeeds but does nothing when setting to the existing value", async () => {
  const projectId = await createProjectStore(emptyProject);
  const store = await openProjectStore(projectId);
  const prev = store.store.getState();
  expect(() => setProjectName(store, emptyProject.name)).not.toThrow();
  expect(store.store.getState()).toBe(prev);
});

describe("undo/redo", () => {
  let store: ProjectStore;
  beforeEach(async () => {
    store = await openProjectStore(await createProjectStore(emptyProject));
  });

  test("basic usage works", () => {
    const initial = store.store.getState();
    store.undo(); // no-op
    expect(store.store.getState()).toBe(initial);
    store.redo(); // no-op
    expect(store.store.getState()).toBe(initial);

    setProjectName(store, "name1");
    setProjectName(store, "name2");

    const description = store.store.getState().undoStack.at(-1)?.description;
    expect(description).toContain("rename");

    store.undo();
    expect(store.store.getState().project.name).toEqual("name1");
    expect(store.store.getState().redoStack.at(-1)?.description).toEqual(description);
    store.undo();
    expect(store.store.getState().project).toEqual(emptyProject);
    expect(store.store.getState().undoStack).toHaveLength(0);

    store.redo();
    expect(store.store.getState().project.name).toEqual("name1");
    store.redo();
    expect(store.store.getState().project.name).toEqual("name2");
    expect(store.store.getState().undoStack.at(-1)?.description).toEqual(description);
    expect(store.store.getState().redoStack).toHaveLength(0);
  });

  test("redo stack is cleared after an update", () => {
    setProjectName(store, "name1");

    store.undo();

    setProjectName(store, "name2");
    expect(store.store.getState().redoStack).toHaveLength(0);
  });

  test("history is limited to 1000 changes", () => {
    for (let i = 1; i <= 1001; i++) {
      setProjectName(store, `name ${i}`);
    }

    expect(store.store.getState().undoStack).toHaveLength(1000);
    expect(store.store.getState().undoStack[0]).toMatchInlineSnapshot(`
      {
        "description": "rename project",
        "inversePatches": [
          {
            "op": "replace",
            "path": [
              "name",
            ],
            "value": "name 1",
          },
        ],
        "patches": [
          {
            "op": "replace",
            "path": [
              "name",
            ],
            "value": "name 2",
          },
        ],
      }
    `);

    store.undo();
    expect(store.store.getState().project.name).toBe("name 1000");
    store.redo();
    expect(store.store.getState().project.name).toBe("name 1001");
  });
});

describe("setCrossoverSpacers()", () => {
  // two strands with one crossover each; crossover ids restart at 0 per strand
  const designWithCrossovers: Design = {
    lattice: "square",
    helices: [
      { id: 0, row: 0, col: 0, numPositions: 32 },
      { id: 1, row: 0, col: 1, numPositions: 32 },
      { id: 2, row: 1, col: 1, numPositions: 32 },
    ],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [
          { helixId: 0, start: 0, end: 15, forward: true },
          { helixId: 1, start: 0, end: 15, forward: false },
        ],
        crossovers: [{ crossoverId: 0, afterDomainIndex: 0, spacer: [] }],
      },
      {
        id: 1,
        type: "staple",
        circular: false,
        domains: [
          { helixId: 1, start: 16, end: 23, forward: true },
          { helixId: 2, start: 16, end: 23, forward: false },
        ],
        crossovers: [{ crossoverId: 0, afterDomainIndex: 0, spacer: [] }],
      },
    ],
    insertions: [],
    deletions: [],
  };

  // a fresh project for every test, so they cannot affect each other
  let store: ProjectStore;
  beforeEach(async () => {
    const projectId = await createProjectStore({ name: "spacers", design: designWithCrossovers });
    store = await openProjectStore(projectId);
  });

  const design = () => store.store.getState().project.design;
  const spacerOf = (strandId: number, crossoverId: number) =>
    design()
      .strands.find((s) => s.id === strandId)
      ?.crossovers.find((c) => c.crossoverId === crossoverId)?.spacer;

  test("sets the spacer on one crossover", () => {
    setCrossoverSpacers(store, [{ strandId: 0, crossoverId: 0 }], ["T", "T", "T"]);
    expect(spacerOf(0, 0)).toEqual(["T", "T", "T"]);
    expect(spacerOf(1, 0)).toEqual([]);
  });

  test("sets the same spacer on several crossovers in one call", () => {
    setCrossoverSpacers(
      store,
      [
        { strandId: 0, crossoverId: 0 },
        { strandId: 1, crossoverId: 0 },
      ],
      ["A", "C"],
    );
    expect(spacerOf(0, 0)).toEqual(["A", "C"]);
    expect(spacerOf(1, 0)).toEqual(["A", "C"]);
  });

  test("replaces an existing spacer rather than appending", () => {
    setCrossoverSpacers(store, [{ strandId: 0, crossoverId: 0 }], ["T", "T"]);
    setCrossoverSpacers(store, [{ strandId: 0, crossoverId: 0 }], ["G"]);
    expect(spacerOf(0, 0)).toEqual(["G"]);
  });

  test("does nothing with no refs", () => {
    const before = design();
    setCrossoverSpacers(store, [], ["T"]);
    expect(design()).toBe(before);
  });

  test("throws on an unknown strand and leaves the design untouched", () => {
    const before = design();
    expect(() =>
      setCrossoverSpacers(
        store,
        [
          { strandId: 0, crossoverId: 0 },
          { strandId: 99, crossoverId: 0 },
        ],
        ["T"],
      ),
    ).toThrow(/strand 99/);
    expect(design()).toBe(before);
    expect(spacerOf(0, 0)).toEqual([]);
  });

  test("throws on an unknown crossover on a known strand", () => {
    expect(() => setCrossoverSpacers(store, [{ strandId: 0, crossoverId: 99 }], ["T"])).toThrow(
      /crossover 99/i,
    );
  });
});

describe("setScaffoldSequence()", () => {
  // a forward scaffold of 4 bases on helix 0
  const designWithScaffold: Design = {
    lattice: "square",
    helices: [{ id: 0, row: 0, col: 0, numPositions: 32 }],
    strands: [
      {
        id: 0,
        type: "scaffold",
        circular: false,
        domains: [{ helixId: 0, start: 0, end: 3, forward: true }],
        crossovers: [],
      },
    ],
    insertions: [],
    deletions: [],
  };

  let store: ProjectStore;
  beforeEach(async () => {
    const projectId = await createProjectStore({ name: "sequence", design: designWithScaffold });
    store = await openProjectStore(projectId);
  });

  const design = () => store.store.getState().project.design;

  test("stores the parsed sequence and starting point", () => {
    setScaffoldSequence(store, 0, "ac gt\n", 2);
    expect(design().scaffoldSequences?.[0]).toEqual({
      sequence: ["A", "C", "G", "T"],
      startingPoint: 2,
    });
  });

  test("replaces an existing sequence", () => {
    setScaffoldSequence(store, 0, "ACGT", 0);
    setScaffoldSequence(store, 0, "TTTTTT", 1);
    expect(design().scaffoldSequences?.[0]).toEqual({
      sequence: ["T", "T", "T", "T", "T", "T"],
      startingPoint: 1,
    });
  });

  test("marks the project as unsaved until the save finishes", async () => {
    expect(store.store.getState().persistenceState).toBe("saved");
    setScaffoldSequence(store, 0, "ACGT", 0);
    expect(store.store.getState().persistenceState).toBe("saving");
    await expect.poll(() => store.store.getState().persistenceState).toBe("saved");
  });

  test("throws on a sequence shorter than the scaffold and leaves the design untouched", () => {
    const before = design();
    expect(() => setScaffoldSequence(store, 0, "ACG", 0)).toThrow(/too short/);
    expect(design()).toBe(before);
    expect(design().scaffoldSequences?.[0]).toBeUndefined();
  });

  test("throws on an invalid base", () => {
    expect(() => setScaffoldSequence(store, 0, "ACXT", 0)).toThrow(/Invalid DNA base: X/);
  });

  test("throws on a starting point outside the sequence", () => {
    expect(() => setScaffoldSequence(store, 0, "ACGT", 4)).toThrow(/Starting point/);
  });
});

//////////////////////////////////
//          edge cases          //
//////////////////////////////////
// pins the clock so each project gets a known edit time
async function createAt(time: string, name: string) {
  vi.setSystemTime(new Date(time));
  return createProjectStore({ ...emptyProject, name });
}

async function listedNames() {
  return (await getProjectList()).map((p) => p.projectName);
}

async function isListed(projectId: string) {
  return (await getProjectList()).some((p) => p.projectId === projectId);
}

describe("getProjectList() order", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("lists the most recently edited project first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await createAt("2026-01-01T00:00:00Z", "oldest");
    await createAt("2026-03-01T00:00:00Z", "newest");
    await createAt("2026-02-01T00:00:00Z", "middle");

    expect(await listedNames()).toEqual(["newest", "middle", "oldest"]);
  });

  test("editing a project moves it to the top once saved", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const firstId = await createAt("2026-01-01T00:00:00Z", "first");
    await createAt("2026-02-01T00:00:00Z", "second");
    const store = await openProjectStore(firstId);

    vi.setSystemTime(new Date("2026-03-01T00:00:00Z"));
    setProjectName(store, "first, edited");
    await expect.poll(() => store.store.getState().persistenceState).toBe("saved");

    expect(await listedNames()).toEqual(["first, edited", "second"]);
  });

  test("an empty database gives an empty list", async () => {
    expect(await getProjectList()).toEqual([]);
  });
});

describe("deleteProject() edge cases", () => {
  test("deleting an id that doesn't exist does nothing", async () => {
    const keptId = await createProjectStore(emptyProject);

    await expect(deleteProject("no-such-project")).resolves.toBeUndefined();
    expect(await isListed(keptId)).toBe(true);
  });

  test("two deletes at the same time share one delete", async () => {
    const projectId = await createProjectStore(emptyProject);

    const first = deleteProject(projectId);
    const second = deleteProject(projectId);

    expect(second).toBe(first);
    await first;
    expect(await isListed(projectId)).toBe(false);
  });

  test("a project can't be opened while it is being deleted", async () => {
    const projectId = await createProjectStore(emptyProject);

    const deleting = deleteProject(projectId);
    await expect(openProjectStore(projectId)).rejects.toThrow("while it is being deleted");
    await deleting;
  });

  test("deleting while the project is still opening closes it and deletes it", async () => {
    const projectId = await createProjectStore(emptyProject);

    const opening = openProjectStore(projectId);
    const deleting = deleteProject(projectId);
    const store = await opening;
    await deleting;

    expect(store.isClosed()).toBe(true);
    setProjectName(store, "too late");
    expect(store.store.getState().project.name).toBe(emptyProject.name);
    expect(await isListed(projectId)).toBe(false);
  });

  test("deleting waits for a pending save, so the save can't bring the project back", async () => {
    const projectId = await createProjectStore(emptyProject);
    const store = await openProjectStore(projectId);

    setProjectName(store, "unsaved change");
    expect(store.store.getState().persistenceState).toBe("saving");
    await deleteProject(projectId);

    expect(await isListed(projectId)).toBe(false);
    await expect(openProjectStore(projectId)).rejects.toThrow("does not exist");
  });

  test("a project can be opened again after a failed open", async () => {
    await expect(openProjectStore("missing")).rejects.toThrow("does not exist");
    const projectId = await createProjectStore(emptyProject);
    await expect(openProjectStore(projectId)).resolves.toBeDefined();
  });
});

describe("undo/redo edge cases", () => {
  test("undo and redo with no history do nothing", async () => {
    const store = await openProjectStore(await createProjectStore(emptyProject));
    const before = store.store.getState();

    store.undo();
    store.redo();

    expect(store.store.getState()).toBe(before);
  });

  test("undo all the way back restores the original, and redo replays in order", async () => {
    const store = await openProjectStore(await createProjectStore(emptyProject));
    setProjectName(store, "one");
    setProjectName(store, "two");

    store.undo();
    store.undo();
    store.undo(); // one more than there is
    expect(store.store.getState().project.name).toBe(emptyProject.name);

    store.redo();
    expect(store.store.getState().project.name).toBe("one");
    store.redo();
    store.redo(); // one more than there is
    expect(store.store.getState().project.name).toBe("two");
  });

  test("undo survives the edit being saved", async () => {
    const store = await openProjectStore(await createProjectStore(emptyProject));
    setProjectName(store, "saved name");
    await expect.poll(() => store.store.getState().persistenceState).toBe("saved");

    store.undo();

    expect(store.store.getState().project.name).toBe(emptyProject.name);
  });
});

describe("persistence", () => {
  test("a reopened project has the saved edits and no undo history", async () => {
    const projectId = await createProjectStore(emptyProject);
    const store = await openProjectStore(projectId);
    setProjectName(store, "persisted");
    await store.close();

    const reopened = await openProjectStore(projectId);

    expect(reopened).not.toBe(store);
    expect(reopened.store.getState().project.name).toBe("persisted");
    expect(reopened.store.getState().undoStack).toEqual([]);
    expect(reopened.store.getState().persistenceState).toBe("saved");
  });

  test("closing twice is safe and edits after closing are ignored", async () => {
    const store = await openProjectStore(await createProjectStore(emptyProject));

    await store.close();
    await store.close();

    expect(() => setProjectName(store, "after close")).not.toThrow();
    expect(store.store.getState().project.name).toBe(emptyProject.name);
  });
});
