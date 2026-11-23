import { Box, Flex, rgba, useMantineTheme } from "@mantine/core";
import { useResizeObserver, useDisclosure } from "@mantine/hooks";
import Konva from "konva";
import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { Layer, Rect, Stage } from "react-konva";
import { MathUtils } from "three";

import {
  computeSlices,
  type Crossover,
  designBounds,
  type Helix,
  helixOrigin,
  HELIX_RADIUS,
  sliceLabel,
  visibleSlices,
} from "@/backend/dna";
import { useEphemeralStore } from "@/stores/ephemeralStore";
import { useProject } from "@/stores/persistentProjectStore";
import { type SelectionGesture, useProjectHistory } from "@/stores/projectHistoryStore";
import { makeColourScale, pickColour } from "@/utils/colourSelection";
import { normaliseWheelDelta } from "@/utils/wheelZoom";

import { useSelectedColours } from "../../../stores/colourScaleStore";
import { ColourScale } from "../ColourScale/ColourScale";
import { ColourScaleOptionsModal } from "../ColourScale/ColourScaleOptionsModal";
import { SelectedCrossover } from "../SelectedCrossover/SelectedCrossover";
import { CircleNode } from "./CircleNode";
import { CrossoverLabel } from "./CrossoverLabel";
import { ARROW_LENGTH_PX, CrossoverLine } from "./CrossoverLine";
import { calculateScale } from "./scaling";
import { TwoDViewBar } from "./TwoDViewBar";

const BORDER_PADDING_PX = 16;
const ZOOM_EPSILON = 0.001;
const MAX_LINE_SPACING_PX = 5;
// how far apart the arrowheads of a double crossover sit along their lines
const ARROW_STAGGER_PX = ARROW_LENGTH_PX + 2;
const MIN_DRAG_PX = 5;
const MIN_SCALE = 1;
const MAX_SCALE = 10;
const ZOOM_BUTTON_FACTOR = 1.25;
const ZOOM_ANIMATION_SPEED = 0.2;
const DREI_SCROLL_BASE = 0.95;

// allow panning with left, middle, and right mouse buttons
Konva.dragButtons = [0, 1, 2];

interface Point2D {
  x: number;
  y: number;
}

interface ResolvedCrossover {
  crossover: Crossover;
  sliceIndex: number;
  fromHelix: Helix;
  toHelix: Helix;
}

interface CrossoverGroupLine {
  key: string;
  crossoverIds: number[];
  // helix centers
  startHelix: Point2D;
  endHelix: Point2D;
  // one segment for a line standing for a single crossover, which also carries a direction
  // arrowhead; a max and a min segment for a group of three or more
  segments: {
    role: "max" | "min";
    start: Point2D;
    end: Point2D;
    arrow?: Point2D;
    hit?: { outward: Point2D; gap: number };
  }[];
  color: string[];
  label: string;
}

export const TwoDView = () => {
  const { colors } = useMantineTheme();
  const marqueeColour = colors.brand[7];
  const [canvasContainerRef, canvasBounds] = useResizeObserver<HTMLDivElement>();
  const width = Math.max(1, Math.floor(canvasBounds.width));
  const height = width;
  const history = useProjectHistory();
  const gesture = useRef<SelectionGesture | null>(null);
  useEffect(() => () => gesture.current?.cancel(), []);
  const design = useProject((state) => state.project.design);
  const orientations = useEphemeralStore((s) => s.visibleSliceOrientations);
  const strandTypes = useEphemeralStore((s) => s.visibleStrandTypes);
  const selectedSlices = useEphemeralStore((s) => s.selectedSlices);
  const selectedCrossoverCount = useEphemeralStore((s) => s.selectedCrossovers.size);
  const [hoveredEdgeID, setHoveredEdgeID] = useState<string | null>(null);
  const [pointerY, setPointerY] = useState(0);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [marqueeCorners, setMarqueeCorners] = useState<{ start: Point2D; end: Point2D } | null>(
    null,
  );
  const suppressClick = useRef(false);
  const [canZoomIn, setCanZoomIn] = useState(true);
  const [canZoomOut, setCanZoomOut] = useState(false);
  const [paletteOpened, { open: openPalette, close: closePalette }] = useDisclosure(false);
  const baseHeatMapColours = useSelectedColours();

  const marquee = marqueeCorners && {
    x: Math.min(marqueeCorners.start.x, marqueeCorners.end.x),
    y: Math.min(marqueeCorners.start.y, marqueeCorners.end.y),
    width: Math.abs(marqueeCorners.end.x - marqueeCorners.start.x),
    height: Math.abs(marqueeCorners.end.y - marqueeCorners.start.y),
  };

  const slicesMap = useMemo(() => computeSlices(design), [design]);
  const bounds = useMemo(() => designBounds(design), [design]);
  const strandsById = useMemo(
    () =>
      new Map(
        design.strands.map((strand) => [
          strand.id,
          {
            strand,
            crossovers: new Map(strand.crossovers.map((c) => [c.crossoverId, c])),
          },
        ]),
      ),
    [design.strands],
  );
  const helicesById = useMemo(
    () => new Map(design.helices.map((helix) => [helix.id, helix])),
    [design.helices],
  );

  const min = bounds.botLeftCorner; // bottom corner = (x: min, y: min)
  const max = bounds.topRightCorner; // top corner = (x: max, y: max)
  const totalWidth = max.x - min.x;
  const totalHeight = max.y - min.y;
  const usableW = width - BORDER_PADDING_PX * 2;
  const usableH = height - BORDER_PADDING_PX * 2;

  const scaleFactor = Math.min(usableW / totalWidth, usableH / totalHeight);
  const { sizeScale, radius } = calculateScale(width, 2 * HELIX_RADIUS * scaleFactor);

  const mapCoord = useCallback(
    (x: number, y: number): Point2D => ({
      x: BORDER_PADDING_PX + ((x - min.x) / totalWidth) * usableW,
      // y axis inversion due to konva top down drawing
      y: height - (BORDER_PADDING_PX + ((y - min.y) / totalHeight) * usableH),
    }),
    [min, totalWidth, totalHeight, usableW, usableH, height],
  );

  const resolvedCrossovers = useMemo(() => {
    const visited = new Set<Crossover>();
    const result: ResolvedCrossover[] = [];

    visibleSlices(slicesMap, orientations, strandTypes).forEach((slice) => {
      if (!selectedSlices.has(slice.index)) return;
      const sliceIndex = slice.index;

      slice.crossovers.forEach((ref) => {
        const entry = strandsById.get(ref.strandId);
        const strand = entry?.strand;
        const crossover = entry?.crossovers.get(ref.crossoverId);
        if (!strand || !crossover || visited.has(crossover)) return;
        visited.add(crossover);

        const fromDomain = strand.domains[crossover.afterDomainIndex];
        const toIndex = crossover.afterDomainIndex + 1;
        // Must safely index back to 0 for circular strands
        const toDomain =
          strand.domains[strand.circular ? toIndex % strand.domains.length : toIndex];
        if (!fromDomain || !toDomain) return;

        const fromHelix = helicesById.get(fromDomain.helixId);
        const toHelix = helicesById.get(toDomain.helixId);
        if (!fromHelix || !toHelix) return;

        result.push({ crossover, sliceIndex, fromHelix, toHelix });
      });
    });

    return result;
  }, [strandsById, helicesById, slicesMap, orientations, strandTypes, selectedSlices]);

  const spacerRange = useMemo(
    () => spacerLengthRange(resolvedCrossovers.map((r) => r.crossover)),
    [resolvedCrossovers],
  );

  const colours = useMemo(
    () => makeColourScale(spacerRange.max - spacerRange.min + 1, baseHeatMapColours),
    [spacerRange, baseHeatMapColours],
  );
  const colourScale = useMemo(() => ({ name: "2d_view", colours }), [colours]);

  const linesToRender = useMemo(() => {
    const helixPairGroups = new Map<
      string,
      { fromHelixId: number; start: Point2D; end: Point2D; crossovers: ResolvedCrossover[] }
    >();
    const colourRange = spacerRange.max - spacerRange.min + 1;

    for (const crossover of resolvedCrossovers) {
      const { fromHelix, toHelix } = crossover;
      const key =
        fromHelix.id < toHelix.id
          ? `${fromHelix.id}-${toHelix.id}`
          : `${toHelix.id}-${fromHelix.id}`;

      let group = helixPairGroups.get(key);
      if (!group) {
        const from = helixOrigin(design.lattice, fromHelix.row, fromHelix.col);
        const to = helixOrigin(design.lattice, toHelix.row, toHelix.col);
        group = {
          fromHelixId: fromHelix.id,
          start: mapCoord(from.x, from.y),
          end: mapCoord(to.x, to.y),
          crossovers: [],
        };
        helixPairGroups.set(key, group);
      }
      group.crossovers.push(crossover);
    }

    const lines: CrossoverGroupLine[] = [];
    const gap = Math.min(MAX_LINE_SPACING_PX * sizeScale, radius * 1.6);

    for (const [groupKey, { fromHelixId, start, end, crossovers }] of helixPairGroups) {
      const count = crossovers.length;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      const nx = length > 0 ? -dy / length : 0;
      const ny = length > 0 ? dx / length : 0;

      // a single or double crossover: each crossover gets a line of its own, so it shows its
      // direction and can be hovered and selected by itself
      if (count <= 2) {
        // arrowheads step along the part of the line that shows between the two circles
        const ux = length > 0 ? dx / length : 0;
        const uy = length > 0 ? dy / length : 0;
        const stagger = Math.min(
          ARROW_STAGGER_PX * sizeScale,
          Math.max(0, length - 2 * radius) / count,
        );

        crossovers
          // longest spacer first, matching the side the max segment of a bigger group sits on
          .toSorted(
            (a, b) =>
              b.crossover.spacer.length - a.crossover.spacer.length ||
              a.crossover.crossoverId - b.crossover.crossoverId,
          )
          .forEach(({ crossover, sliceIndex, fromHelix }, i) => {
            const centred = i - (count - 1) / 2;
            const offset = -centred * gap;
            const along = centred * stagger;
            const a = { x: start.x + nx * offset, y: start.y + ny * offset };
            const b = { x: end.x + nx * offset, y: end.y + ny * offset };
            // the line runs the way the strand does (5' to 3'), which may be against the group
            const withGroup = fromHelix.id === fromHelixId;
            const spacerCount = crossover.spacer.length;

            lines.push({
              key: `${groupKey}:${crossover.crossoverId}`,
              crossoverIds: [crossover.crossoverId],
              startHelix: start,
              endHelix: end,
              segments: [
                {
                  role: "max",
                  start: withGroup ? a : b,
                  end: withGroup ? b : a,
                  arrow: { x: (a.x + b.x) / 2 + ux * along, y: (a.y + b.y) / 2 + uy * along },
                  hit:
                    count === 2
                      ? { outward: { x: nx * Math.sign(offset), y: ny * Math.sign(offset) }, gap }
                      : undefined,
                },
              ],
              color: [pickColour(spacerCount - spacerRange.min, colourRange, colours)],
              label: `S${sliceLabel(sliceIndex)}\n${spacerCount} spacer${spacerCount === 1 ? "" : "s"}`,
            });
          });
        continue;
      }

      // three or more: summarised as a max and a min segment, hovered and selected together
      const maxSpacerCount = Math.max(...crossovers.map((c) => c.crossover.spacer.length));
      const minSpacerCount = Math.min(...crossovers.map((c) => c.crossover.spacer.length));

      const groupColour: string[] = [
        pickColour(maxSpacerCount - spacerRange.min, colourRange, colours),
      ];
      if (maxSpacerCount !== minSpacerCount) {
        groupColour.push(pickColour(minSpacerCount - spacerRange.min, colourRange, colours));
      }

      lines.push({
        key: groupKey,
        crossoverIds: crossovers.map((c) => c.crossover.crossoverId),
        startHelix: start,
        endHelix: end,
        segments: [
          { role: "max" as const, offset: gap / 2 },
          { role: "min" as const, offset: -gap / 2 },
        ].map(({ role, offset }) => ({
          role,
          start: { x: start.x + nx * offset, y: start.y + ny * offset },
          end: { x: end.x + nx * offset, y: end.y + ny * offset },
        })),
        color: groupColour,
        label: `${count} crossovers`,
      });
    }

    return lines;
  }, [resolvedCrossovers, design.lattice, mapCoord, colours, spacerRange, radius, sizeScale]);

  const visibleCrossoverIds = useMemo(
    () => linesToRender.flatMap((line) => line.crossoverIds),
    [linesToRender],
  );
  const prevGroups = useRef<Map<string, number[]> | null>(null);

  // Bulk remove from-to helix groups from selected crossover is changes to crossovers within group occur
  useEffect(() => {
    const next = new Map(linesToRender.map((l) => [l.key, l.crossoverIds]));
    const prev = prevGroups.current;
    prevGroups.current = next;
    if (!prev) return;

    const containsSameIds = (a: number[], b: number[]): boolean => {
      if (a.length !== b.length) return false;
      const ids = new Set(b);
      return a.every((id) => ids.has(id));
    };

    const toDeselect = new Set<number>();

    // Deselecting all groups with changed crossovers in prev state
    for (const [key, ids] of next) {
      const old = prev.get(key);
      if (!old || !containsSameIds(old, ids)) {
        old?.forEach((id) => toDeselect.add(id));
        ids.forEach((id) => toDeselect.add(id));
      }
    }

    // Deselcting groups that don't exist in next state
    for (const [key, old] of prev) {
      if (!next.has(key)) {
        old.forEach((id) => toDeselect.add(id));
      }
    }

    const current = useEphemeralStore.getState().selectedCrossovers;
    if (![...toDeselect].some((id) => current.has(id))) return; // no change in state

    const cleared = new Set(current);
    toDeselect.forEach((id) => cleared.delete(id));
    history.applyDerivedSelection({ selectedCrossovers: cleared });
  }, [linesToRender, history]);

  const stageRef = useRef<Konva.Stage | null>(null);

  const viewCentre = { x: width / 2, y: height / 2 };
  const zoomRef = useRef({
    target: 1,
    pointer: { x: 0, y: 0 },
    world: { x: 0, y: 0 },
    // stores ID of the current animation frame, or 0 if there is none
    frame: 0,
  });

  const animateZoom = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const zoom = zoomRef.current;

    const scale = stage.scaleX() + (zoom.target - stage.scaleX()) * ZOOM_ANIMATION_SPEED;
    stage.scale({
      x: scale,
      y: scale,
    });

    // Zoom to pointer
    stage.position(
      boundToView(
        {
          x: zoom.pointer.x - zoom.world.x * scale,
          y: zoom.pointer.y - zoom.world.y * scale,
        },
        stage,
      ),
    );
    setView({ scale, x: stage.x(), y: stage.y() });

    // Request additional frame, or reset if finished
    if (Math.abs(zoom.target - scale) > ZOOM_EPSILON) {
      zoom.frame = requestAnimationFrame(animateZoom);
    } else {
      zoom.frame = 0;
    }
  };

  // Allows user to zoom towards a particular point to a given zoom factor
  const zoomTowards = (factor: number, pointer: { x: number; y: number }) => {
    const stage = stageRef.current;
    if (!stage) return;
    const zoom = zoomRef.current;

    if (!zoom.frame) {
      zoom.target = stage.scaleX();
    }

    zoom.target = MathUtils.clamp(zoom.target * factor, MIN_SCALE, MAX_SCALE);
    setCanZoomIn(zoom.target + ZOOM_EPSILON < MAX_SCALE);
    setCanZoomOut(zoom.target - ZOOM_EPSILON > MIN_SCALE);
    zoom.pointer = pointer;

    // Zoom to cursor
    zoom.world = {
      x: (pointer.x - stage.x()) / stage.scaleX(),
      y: (pointer.y - stage.y()) / stage.scaleX(),
    };

    if (!zoom.frame) {
      zoom.frame = requestAnimationFrame(animateZoom);
    }
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const pointer = stageRef.current?.getPointerPosition();

    if (pointer) {
      const zoomDelta = normaliseWheelDelta(e.evt);
      zoomTowards(Math.pow(DREI_SCROLL_BASE, zoomDelta), pointer);
    }
  };

  // memo geometry when panning and zooming
  const crossoverLines = useMemo(
    () =>
      linesToRender.flatMap((line) =>
        line.segments.map((segment) => (
          <CrossoverLine
            key={`${line.key}:${segment.role}`}
            crossoverIds={line.crossoverIds}
            sizeScale={sizeScale}
            start={segment.start}
            end={segment.end}
            arrow={segment.arrow}
            hit={segment.hit}
            scale={view.scale}
            color={segment.role === "min" && line.color.length > 1 ? line.color[1] : line.color[0]}
            isHovered={hoveredEdgeID === line.key}
            onSelect={() => {
              if (suppressClick.current) return;

              const next = new Set(useEphemeralStore.getState().selectedCrossovers);
              const allSelected = line.crossoverIds.every((id) => next.has(id));
              line.crossoverIds.forEach((id) => {
                if (allSelected) {
                  next.delete(id);
                } else {
                  next.add(id);
                }
              });
              useEphemeralStore.setState({ selectedCrossovers: next });
            }}
            onHover={(isOver) => {
              setHoveredEdgeID(isOver ? line.key : null);
              const p = stageRef.current?.getPointerPosition();
              if (isOver && p) setPointerY(p.y);
            }}
          />
        )),
      ),
    [linesToRender, sizeScale, view.scale, hoveredEdgeID],
  );
  const circleNodes = useMemo(
    () =>
      design.helices.map((helix) => {
        const origin = helixOrigin(design.lattice, helix.row, helix.col);
        const position = mapCoord(origin.x, origin.y);
        return (
          <CircleNode
            key={`helix-${helix.id}`}
            helix={helix}
            x={position.x}
            y={position.y}
            radius={radius}
            scale={view.scale}
          />
        );
      }),
    [design.helices, design.lattice, mapCoord, radius, view.scale],
  );
  const hoveredLine = linesToRender.find((line) => line.key === hoveredEdgeID);

  return (
    <>
      <TwoDViewBar
        showSelectAll={selectedCrossoverCount < visibleCrossoverIds.length}
        showDeselectAll={selectedCrossoverCount > 0}
        canZoomIn={canZoomIn}
        canZoomOut={canZoomOut}
        onZoomIn={() => zoomTowards(ZOOM_BUTTON_FACTOR, viewCentre)}
        onZoomOut={() => zoomTowards(1 / ZOOM_BUTTON_FACTOR, viewCentre)}
        onAlternateColours={() => openPalette()}
        onSelectAll={() => {
          useEphemeralStore.setState({
            selectedCrossovers: new Set(visibleCrossoverIds),
          });
        }}
        onDeselectAll={() => useEphemeralStore.setState({ selectedCrossovers: new Set() })}
      />
      <Box className="w-full px-3 pb-3">
        <Box className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
          <Flex
            ref={canvasContainerRef}
            pos="relative"
            miw={0}
            h={height + 2}
            className="my-4 w-full overflow-hidden rounded-md border border-gray-400 bg-gray-50"
          >
            {canvasBounds.width > 0 && (
              <Stage
                ref={stageRef}
                width={width}
                height={height}
                draggable
                onContextMenu={(e) => e.evt.preventDefault()}
                onPointerDown={(e) => {
                  suppressClick.current = false;
                  if (!e.evt.shiftKey || e.evt.button !== 0) {
                    return;
                  }

                  const stage = stageRef.current;
                  const point = stage?.getRelativePointerPosition();
                  if (!stage || !point) {
                    return;
                  }
                  if (e.evt.target instanceof Element) {
                    e.evt.target.setPointerCapture(e.evt.pointerId);
                  }
                  gesture.current = history.beginGesture(() => {
                    gesture.current = null;
                    suppressClick.current = true;
                    setMarqueeCorners(null);
                    stage.draggable(true);
                  });
                  setMarqueeCorners({ start: point, end: point });
                  stage.draggable(false);
                }}
                onPointerUp={() => {
                  const stage = stageRef.current;
                  if (!stage || !marquee || !gesture.current) {
                    return;
                  }

                  setMarqueeCorners(null);
                  stage.draggable(true);
                  if (Math.hypot(marquee.width, marquee.height) * stage.scaleX() <= MIN_DRAG_PX) {
                    gesture.current.commit();
                    gesture.current = null;
                    return;
                  }

                  suppressClick.current = true;
                  const selectedCrossovers = new Set(
                    useEphemeralStore.getState().selectedCrossovers,
                  );
                  for (const line of linesToRender) {
                    const x = (line.startHelix.x + line.endHelix.x) / 2;
                    const y = (line.startHelix.y + line.endHelix.y) / 2;
                    if (
                      x >= marquee.x &&
                      x <= marquee.x + marquee.width &&
                      y >= marquee.y &&
                      y <= marquee.y + marquee.height
                    ) {
                      line.crossoverIds.forEach((id) => selectedCrossovers.add(id));
                    }
                  }
                  useEphemeralStore.setState({ selectedCrossovers });
                  gesture.current.commit();
                  gesture.current = null;
                }}
                onPointerCancel={() => {
                  gesture.current?.cancel();
                  const stage = stageRef.current;
                  if (stage && marqueeCorners) {
                    setMarqueeCorners(null);
                    stage.draggable(true);
                  }
                }}
                onWheel={handleWheel}
                onDragMove={(e) => {
                  const stage = stageRef.current;
                  if (!stage || e.target !== stage) return; // ignore bubbled drags from children
                  setView({ scale: stage.scaleX(), x: stage.x(), y: stage.y() });
                }}
                onPointerMove={() => {
                  if (marqueeCorners) {
                    const point = stageRef.current?.getRelativePointerPosition();
                    if (point) {
                      setMarqueeCorners({ ...marqueeCorners, end: point });
                    }
                  }
                  if (hoveredEdgeID === null) return;
                  const p = stageRef.current?.getPointerPosition();
                  if (p) setPointerY(p.y);
                }}
                dragBoundFunc={(pos) => {
                  const stage = stageRef.current;
                  if (!stage) return pos;
                  return boundToView(pos, stage);
                }}
              >
                {/* Bottom layer: Crossover lines */}
                <Layer>{crossoverLines}</Layer>
                <Layer>
                  {/* Middle element: Circle nodes */}
                  {circleNodes}

                  {/* Top element: crossover count and spacer count per line */}
                  {hoveredLine && (
                    <CrossoverLabel
                      key={`label-${hoveredLine.key}`}
                      start={hoveredLine.startHelix}
                      end={hoveredLine.endHelix}
                      label={hoveredLine.label}
                      hovered
                      pointerY={pointerY}
                      view={view}
                      viewWidth={width}
                      viewHeight={height}
                    />
                  )}
                  {marquee && (
                    <Rect
                      {...marquee}
                      listening={false}
                      stroke={marqueeColour}
                      strokeWidth={1}
                      strokeScaleEnabled={false}
                      fill={rgba(marqueeColour, 0.1)}
                    />
                  )}
                </Layer>
              </Stage>
            )}
          </Flex>
          <ColourScale colourScale={colourScale} min={spacerRange.min} max={spacerRange.max} />
        </Box>
        <SelectedCrossover />
        <ColourScaleOptionsModal opened={paletteOpened} onClose={closePalette} />
      </Box>
    </>
  );
};

function spacerLengthRange(crossovers: Iterable<Crossover>): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;

  for (const crossover of crossovers) {
    const n = crossover.spacer.length;
    if (n < min) min = n;
    if (n > max) max = n;
  }

  if (min === Infinity) {
    min = 0;
    max = 0;
  }

  return { min, max };
}

const boundToView = (pos: { x: number; y: number }, stage: Konva.Stage) => {
  const scale = stage.scaleX();
  const stageWidth = stage.width();
  const stageHeight = stage.height();

  const minX = stageWidth * (1 - scale);
  const maxX = 0;
  const minY = stageHeight * (1 - scale);
  const maxY = 0;

  return {
    x: Math.max(minX, Math.min(maxX, pos.x)),
    y: Math.max(minY, Math.min(maxY, pos.y)),
  };
};
