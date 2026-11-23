import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { DEFAULT_SCALE_NAME, getScaleColours } from "@/utils/colourScaleOptions";

interface ColourScaleState {
  paletteName: string;
  reversed: boolean;
  setPalette: (paletteName: string, reversed: boolean) => void;
}

export const useColourScaleStore = create<ColourScaleState>()(
  persist(
    (set) => ({
      paletteName: DEFAULT_SCALE_NAME,
      reversed: false,
      setPalette: (paletteName, reversed) => set({ paletteName, reversed }),
    }),
    {
      name: "colour-scale",
      //  only saving relevant value fields for persistence
      partialize: (state) => ({
        paletteName: state.paletteName,
        reversed: state.reversed,
      }),
    },
  ),
);

export function useSelectedColours(): string[] {
  const scaleName = useColourScaleStore((s) => s.paletteName);
  const reversed = useColourScaleStore((s) => s.reversed);
  return useMemo(() => getScaleColours(scaleName, reversed), [scaleName, reversed]).colours;
}
