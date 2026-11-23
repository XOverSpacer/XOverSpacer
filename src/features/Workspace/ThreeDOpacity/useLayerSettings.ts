import { useState } from "react";

import { computeSlices, pruneSelection } from "@/backend/dna";
import { useEphemeralStore } from "@/stores/ephemeralStore";
import { useProject } from "@/stores/persistentProjectStore";

import type { LayerVisibility, OpacitySettings } from "./ThreeDOpacity";

type OpacityKey = keyof OpacitySettings;

export function useLayerSettings() {
  const visibleStrandTypes = useEphemeralStore((state) => state.visibleStrandTypes);
  const design = useProject((state) => state.project.design);

  // remember cylinder opacity for when strands are shown or hidden
  const [opacity, setOpacity] = useState({
    cylinders: visibleStrandTypes.size > 0 ? 0.15 : 1,
    cylindersWithoutStrands: 1,
    scaffolds: 1,
    staples: 1,
  });

  const [cylindersVisible, setCylindersVisible] = useState(true);
  const [cylinderAdjusted, setCylinderAdjusted] = useState(false);

  // eye bottons control visibility without resetting slider values
  const visible: LayerVisibility = {
    cylinders: cylindersVisible,
    scaffolds: visibleStrandTypes.has("scaffold"),
    staples: visibleStrandTypes.has("staple"),
  };

  // hide cylinders without overwrting the saved opacity
  const renderedOpacity: OpacitySettings = {
    ...opacity,
    cylinders: cylindersVisible ? opacity.cylinders : 0,
  };

  const handleOpacityChange = (key: keyof OpacitySettings, value: number) => {
    if (key === "cylinders") {
      setCylinderAdjusted(true);
    }

    setOpacity((prev) => ({ ...prev, [key]: value }));
  };

  const handleVisibilityChange = (key: OpacityKey, isVisible: boolean) => {
    if (key === "cylinders") {
      setCylindersVisible(isVisible);
      return;
    }

    const strandType = key === "scaffolds" ? "scaffold" : "staple";
    const {
      visibleStrandTypes: current,
      visibleSliceOrientations,
      selectedSlices,
      selectedCrossovers,
    } = useEphemeralStore.getState();
    const next = new Set(current);

    if (isVisible) {
      next.add(strandType);
    } else {
      next.delete(strandType);
    }

    // fade cylinders when strands first appear, unless manually adjusted
    if (current.size === 0 && next.size > 0 && !cylinderAdjusted) {
      setOpacity((prev) => ({ ...prev, cylinders: 0.15 }));
    }

    // slices and crossovers of a hidden strand type are no longer shown, so deselect them
    const pruned = pruneSelection(computeSlices(design), visibleSliceOrientations, next, {
      slices: selectedSlices,
      crossovers: selectedCrossovers,
    });

    useEphemeralStore.setState({
      visibleStrandTypes: next,
      selectedSlices: pruned.slices,
      selectedCrossovers: pruned.crossovers,
    });
  };

  return {
    opacity,
    visible,
    renderedOpacity,
    handleOpacityChange,
    handleVisibilityChange,
  };
}
