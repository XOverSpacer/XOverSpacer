import { memo } from "react";

import type { ColourScaleType } from "@/utils/colourScaleOptions";

interface ColourScaleProps {
  colourScale: ColourScaleType;
  min: number;
  max: number;
}

/* example usage
// Note: colours must be unique!
const colours = [
  "#3469e5",
  "#79a5f1",
  "#cddced",
  "#f8c69e",
  "#f29262",
  "#ef624f",
];
return (
  <>
    <ColourScale colourScale={{name: "example", colours}} min={0} max={6}></ColourScale>
  </>
);
*/
export const ColourScale = memo(function ColourScale({ colourScale, min, max }: ColourScaleProps) {
  return (
    <div className={`my-4 flex gap-1`}>
      <div className="flex w-[20px] flex-col">
        {colourScale.colours.toReversed().map((colour) => (
          <div
            key={`${colour}-${colourScale.name}`}
            className="min-h-0 flex-1"
            style={{ backgroundColor: colour }}
          />
        ))}
      </div>

      <div className="flex min-w-[2ch] flex-col justify-between text-center font-[500] tabular-nums">
        <span>{max}</span>
        <span>{min}</span>
      </div>
    </div>
  );
});
