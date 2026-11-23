import { useCursor } from "@react-three/drei";
import { Group, Line } from "react-konva";

import { useEphemeralStore } from "@/stores/ephemeralStore";

interface Point2D {
  x: number;
  y: number;
}

// arrowhead size on screen at the canonical canvas width, whatever the zoom; grows with sizeScale
export const ARROW_LENGTH_PX = 9;
const ARROW_WIDTH_PX = 9;
// min ratio of arrow to stroke
const MIN_ARROW_TO_STROKE = 2;

interface CrossoverLineProps {
  crossoverIds: number[];
  start: Point2D;
  end: Point2D;
  arrow?: Point2D; // centre of the direction arrowhead, for a line standing for one crossover
  scale?: number; // stage zoom, which the arrowhead is sized against
  color: string;
  sizeScale: number;
  isHovered: boolean;
  hit?: { outward: Point2D; gap: number };
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}

const SELECTED_COLOUR = "red";
const HOVERED_COLOUR = "gold";
const HIT_STROKE_WIDTH = 9;

export const CrossoverLine = ({
  crossoverIds,
  start,
  end,
  arrow,
  scale = 1,
  color,
  sizeScale,
  isHovered,
  hit,
  onSelect,
  onHover,
}: CrossoverLineProps) => {
  // boolean selector: this marker re-renders only when its own membership changes
  const selected = useEphemeralStore((s) =>
    crossoverIds.every((id) => s.selectedCrossovers.has(id)),
  );
  const activeColor = selected ? SELECTED_COLOUR : isHovered ? HOVERED_COLOUR : color;
  const strokeWidth = (selected ? 4 : 3) * sizeScale;

  useCursor(isHovered);

  // arrowhead pointing the way the strand runs (5' to 3'), from start to end
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const ux = length > 0 ? (end.x - start.x) / length : 0;
  const uy = length > 0 ? (end.y - start.y) / length : 0;
  // fixed on screen at low zoom, but never narrower than a multiple of the line, which does
  // thicken with zoom and would otherwise swallow the arrowhead
  const arrowScale = Math.max(
    sizeScale / scale,
    (MIN_ARROW_TO_STROKE * strokeWidth) / ARROW_WIDTH_PX,
  );
  const halfLength = (ARROW_LENGTH_PX * arrowScale) / 2;
  const halfWidth = ((ARROW_WIDTH_PX + (selected ? 1 : 0)) * arrowScale) / 2;
  const centre = arrow ?? start;
  const tip = { x: centre.x + ux * halfLength, y: centre.y + uy * halfLength };
  const base = { x: centre.x - ux * halfLength, y: centre.y - uy * halfLength };

  const hitWidth = HIT_STROKE_WIDTH * sizeScale;
  // stop at the halfway point to the paired line so we can keep the full width on the outer side
  const shift = hit ? (hitWidth - hit.gap) / 4 : 0;
  const dx = hit ? hit.outward.x * shift : 0;
  const dy = hit ? hit.outward.y * shift : 0;

  return (
    <Group
      onClick={onSelect}
      onPointerOver={() => onHover(true)}
      onPointerOut={() => onHover(false)}
    >
      <Line
        points={[start.x, start.y, end.x, end.y]}
        stroke={activeColor}
        strokeWidth={strokeWidth}
        hitStrokeWidth={hit ? 0 : hitWidth}
        lineCap="round"
        dash={selected ? [4 * sizeScale, 8 * sizeScale] : undefined}
      />
      {hit && (
        <Line
          points={[start.x + dx, start.y + dy, end.x + dx, end.y + dy]}
          stroke="transparent"
          strokeWidth={(hitWidth + hit.gap) / 2}
          lineCap="round"
        />
      )}
      {arrow && length > 0 && (
        <Line
          points={[
            tip.x,
            tip.y,
            base.x - uy * halfWidth,
            base.y + ux * halfWidth,
            base.x + uy * halfWidth,
            base.y - ux * halfWidth,
          ]}
          closed
          fill={activeColor}
        />
      )}
    </Group>
  );
};
