import { Box, Tooltip } from "@mantine/core";
import { ScissorsLineDashed } from "lucide-react";
import { useMemo } from "react";

import {
  computeSlices,
  latticeOrientations,
  pruneSelection,
  type SliceOrientation,
} from "@/backend/dna";
import {
  CheckboxSelector,
  type CheckboxOption,
} from "@/components/CheckboxSelector/CheckboxSelector";
import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";
import { useEphemeralStore } from "@/stores/ephemeralStore";
import { useProject } from "@/stores/persistentProjectStore";

const LABELS: Record<SliceOrientation, string> = {
  horizontal: "Horizontal",
  vertical: "Vertical",
  up_right: "Up (60°)",
  down_right: "Down (60°)",
};

export const XOverSlicesSelector = () => {
  const design = useProject((state) => state.project.design);
  const visibleSliceOrientations = useEphemeralStore((s) => s.visibleSliceOrientations);
  const slices = useMemo(() => computeSlices(design), [design]);

  const options: CheckboxOption<SliceOrientation>[] = useMemo(
    () =>
      latticeOrientations(design.lattice).map((value) => ({
        value,
        label: LABELS[value],
      })),
    [design.lattice],
  );

  const setOrientations = (next: ReadonlySet<SliceOrientation>) => {
    const { selectedSlices, selectedCrossovers, visibleStrandTypes } = useEphemeralStore.getState();
    const pruned = pruneSelection(slices, next, visibleStrandTypes, {
      slices: selectedSlices,
      crossovers: selectedCrossovers,
    });
    useEphemeralStore.setState({
      visibleSliceOrientations: next,
      selectedSlices: pruned.slices,
      selectedCrossovers: pruned.crossovers,
    });
  };

  const allowCheckboxes = useEphemeralStore((s) => s.visibleStrandTypes.size > 0);

  return (
    <Box bg="white" className="rounded-lg border border-gray-300">
      <SubSectionTitleRow title="X-over Slices" icon={ScissorsLineDashed} titleOffsetY={2} />
      <Tooltip
        label="Slices are only displayed for visible strand types"
        disabled={allowCheckboxes}
        position="right"
        withArrow
        multiline
        w={220}
      >
        <Box>
          <CheckboxSelector
            options={options}
            inactive={!allowCheckboxes}
            selected={visibleSliceOrientations}
            onChange={setOrientations}
          />
        </Box>
      </Tooltip>
    </Box>
  );
};
