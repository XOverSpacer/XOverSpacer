import { create } from "zustand";

import type { SliceOrientation, StrandType } from "@/backend/dna";

import type { ProjectStore } from "./persistentProjectStore";

export interface EphemeralState {
  visibleStrandTypes: ReadonlySet<StrandType>;
  stapleSpacerHeatmap: boolean;
  visibleSliceOrientations: ReadonlySet<SliceOrientation>;
  // scales the opacity of the 3d slice markers, 0 hides them
  sliceOpacity: number;
  fullScreen: boolean;
  currentProject?: ProjectStore;
  // base indices of selected slices
  selectedSlices: ReadonlySet<number>;
  // ids of selected crossovers
  selectedCrossovers: ReadonlySet<number>;
  // the user turned off the warning about scaffold spacers leaving staples unpaired.
  hideUnpairedStapleWarning: boolean;
}

export const useEphemeralStore = create<EphemeralState>()(() => ({
  visibleStrandTypes: new Set<StrandType>(),
  stapleSpacerHeatmap: false,
  visibleSliceOrientations: new Set<SliceOrientation>(),
  sliceOpacity: 1,
  fullScreen: false,
  currentProject: undefined,
  selectedSlices: new Set<number>(),
  selectedCrossovers: new Set<number>(),
  hideUnpairedStapleWarning: false,
}));

export function resetEphemeralStore() {
  useEphemeralStore.setState(useEphemeralStore.getInitialState());
}

export function openProject(project: ProjectStore) {
  useEphemeralStore.setState({
    ...useEphemeralStore.getInitialState(),
    currentProject: project,
  });
}

export function closeProject(projectId: string) {
  if (useEphemeralStore.getState().currentProject?.store.getState().projectId !== projectId) {
    return;
  }

  resetEphemeralStore();
}
