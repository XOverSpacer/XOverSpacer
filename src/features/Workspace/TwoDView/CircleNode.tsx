import { Circle, Group, Text } from "react-konva";

import type { Helix } from "@/backend/dna/design";

interface CircleNode {
  helix: Helix;
  x: number;
  y: number;
  radius: number;
  scale: number;
}

const CHAR_WIDTH = 0.6;
const MIN_FONT_PX = 9;

export const CircleNode = ({ helix, x, y, radius, scale }: CircleNode) => {
  const labelText = `${helix.id}`;
  // we can use 80% of the circle's diameter comfortably
  const fontSize = Math.min(radius, (1.6 * radius) / (labelText.length * CHAR_WIDTH));
  const showLabel = fontSize * scale >= MIN_FONT_PX;

  return (
    <Group x={x} y={y}>
      <Circle radius={radius} fill="#D0EBFF" stroke="#6796F0" strokeWidth={2} />
      {showLabel && (
        <Text
          ref={(node) => {
            // centres the text
            node?.offset({ x: node.width() / 2, y: node.height() / 2 });
          }}
          text={labelText}
          fontSize={fontSize}
          fontFamily="Rubik"
          fontStyle="600"
          listening={false}
        />
      )}
    </Group>
  );
};
