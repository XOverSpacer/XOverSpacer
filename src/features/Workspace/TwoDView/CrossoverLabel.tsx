import { Group, Rect, Text } from "react-konva";

interface Point2D {
  x: number;
  y: number;
}

interface StageInfo {
  scale: number;
  x: number;
  y: number;
}

interface CrossoverLabelProps {
  start: Point2D;
  end: Point2D;
  label: string;
  hovered: boolean;
  pointerY: number;
  view: StageInfo;
  viewWidth: number;
  viewHeight: number;
}

const FONT_SIZE = 14;
const LINE_HEIGHT = 16;
const VIEW_MARGIN = 6;
const BOX_PAD_X = 6;
const BOX_PAD_Y = 4;
const MIN_BOX_WIDTH = 36;
const FONT_WEIGHT = "600";
const FONT = `${FONT_WEIGHT} ${FONT_SIZE}px Rubik`;
// Gap between mouse and box is greater when below so it is not covered by icon
const GAP_ABOVE = 10;
const GAP_BELOW = 22;

let measuringCanvas: CanvasRenderingContext2D | null = null;

// Returns pixel width of a string
const getPixelWidth = (text: string): number => {
  measuringCanvas ??= document.createElement("canvas").getContext("2d");
  if (!measuringCanvas) return -1;
  measuringCanvas.font = FONT;
  return measuringCanvas.measureText(text).width;
};

export const CrossoverLabel = ({
  start,
  end,
  label,
  hovered,
  pointerY,
  view,
  viewWidth,
  viewHeight,
}: CrossoverLabelProps) => {
  if (!hovered) return null;
  if (!label || viewWidth <= MIN_BOX_WIDTH || viewHeight <= LINE_HEIGHT) return null;

  // Set middle of box to be centered over the crossover line
  const midX = (start.x + end.x) / 2;
  const originX = midX * view.scale + view.x;

  const lines = label.split("\n"); // label format has 2 lines (x crossovers\n x spacers)
  const widestLine = Math.max(...lines.map(getPixelWidth));

  const maxBoxWidth = viewWidth - VIEW_MARGIN * 2;
  const dynamicWidth = Math.ceil(widestLine) + BOX_PAD_X * 2;
  const boxWidth = Math.min(maxBoxWidth, Math.max(MIN_BOX_WIDTH, dynamicWidth));

  const boxHeight = lines.length * LINE_HEIGHT + BOX_PAD_Y * 2;

  // Adjusts box perimeters if they are beyond the view bounds if needed
  const left = Math.max(
    VIEW_MARGIN,
    Math.min(originX - boxWidth / 2, viewWidth - VIEW_MARGIN - boxWidth),
  );
  // Box appears above mouse, unless exceeding boundaries, where it'll sit below
  let top = pointerY - GAP_ABOVE - boxHeight;
  if (top < VIEW_MARGIN) {
    top = pointerY + GAP_BELOW;
  }
  top = Math.max(VIEW_MARGIN, Math.min(top, viewHeight - VIEW_MARGIN - boxHeight));

  // Cancel the typical zoom effect of stage
  const inv = 1 / view.scale;

  return (
    <Group
      x={(left - view.x) * inv}
      y={(top - view.y) * inv}
      scaleX={inv}
      scaleY={inv}
      listening={false}
    >
      <Rect
        width={boxWidth}
        height={boxHeight}
        fill="white"
        opacity={0.85}
        cornerRadius={4}
        stroke="#cbd5e1"
        strokeWidth={1}
      />
      <Text
        text={label}
        fontSize={FONT_SIZE}
        fontFamily="Rubik"
        fontStyle={FONT_WEIGHT}
        lineHeight={LINE_HEIGHT / FONT_SIZE}
        x={BOX_PAD_X}
        y={BOX_PAD_Y}
        width={boxWidth - BOX_PAD_X * 2}
        align="center"
        wrap="none"
      />
    </Group>
  );
};
