import { LoadingOverlay } from "@mantine/core";
import { Center, GizmoHelper, GizmoViewport, Grid, Html, Line, useCursor } from "@react-three/drei";
import { Canvas, invalidate, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import type { Group, MeshStandardMaterial, Object3D, RaycasterParameters, Sphere } from "three";
import {
  Box3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  OrthographicCamera,
  PerspectiveCamera,
  Spherical,
  Vector3,
} from "three";

import {
  HELIX_RADIUS,
  RISE_PER_BASE,
  Z_DIRECTION,
  computeSlices,
  designBounds,
  helixOrigin,
  helixIntervals,
  indexToZ,
  sliceLabel,
  strandSegments,
  visibleSlices,
  type Bounds2D,
  type Design,
  type Point3D,
  type Slice,
  type Strand,
  type StrandSegment,
} from "@/backend/dna";
import { useEphemeralStore } from "@/stores/ephemeralStore";
import { useProject } from "@/stores/persistentProjectStore";
import { useProjectHistory } from "@/stores/projectHistoryStore";
import { type ColourScaleType } from "@/utils/colourScaleOptions";
import { normaliseWheelDelta } from "@/utils/wheelZoom";

import { useSelectedColours } from "../../../stores/colourScaleStore";
import { ColourScale } from "../ColourScale/ColourScale";
import type { OpacitySettings } from "../ThreeDOpacity/ThreeDOpacity";
import { CameraControls } from "./CameraControls";
import { CustomCameraControls } from "./CustomCameraControls";
import { Select } from "./Select";
import { spacerColour, stapleSpacerHeatmap, type SpacerHeatmap } from "./spacerHeatmap";
import { strandTubeGeometry } from "./strandTube";
import { Transparency } from "./Transparency";

const ORTHO_ZOOM_MAX_PX_PER_NM = 150;
const CAMERA_FOV_DEGREES = 60;
const CAMERA_NEAR_CLIP = 0.1;
const CAMERA_MIN_FAR_CLIP = 1000;
const CAMERA_INIT_POS_X = 12;
const CAMERA_INIT_POS_Y = 10;
const CAMERA_INIT_POS_Z = 24;

const EPSILON = 1e-6;

export interface ThreeDViewProps {
  ref?: Ref<ThreeDViewHandle>;
  orthographic: boolean;
  opacity: OpacitySettings;
}

export interface ThreeDViewHandle {
  fitToScreen(enableTransition?: boolean): void;
  zoomIn(): void;
  zoomOut(): void;
}

export function ThreeDView({ ref, orthographic, opacity }: ThreeDViewProps) {
  const viewCamera = useMemo(() => {
    const camera = orthographic
      ? new OrthographicCamera(0, 0, 0, 0, CAMERA_NEAR_CLIP, CAMERA_MIN_FAR_CLIP)
      : new PerspectiveCamera(CAMERA_FOV_DEGREES, 1, CAMERA_NEAR_CLIP, CAMERA_MIN_FAR_CLIP);
    camera.position.set(CAMERA_INIT_POS_X, CAMERA_INIT_POS_Y, CAMERA_INIT_POS_Z);
    camera.lookAt(0, 0, 0);
    return camera;
  }, [orthographic]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraControlsRef = useRef<CustomCameraControls>(null);
  const sceneRef = useRef<Group>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [radius, setRadius] = useState<number | null>(null);

  const fitToScreen = useCallback((enableTransition = true) => {
    const controls = cameraControlsRef.current;
    const scene = sceneRef.current;
    if (controls && scene) {
      scene.updateWorldMatrix(true, true);
      const sphere = CustomCameraControls.createBoundingSphere(scene);
      const camera = controls.camera;
      if (camera instanceof OrthographicCamera) {
        const fitZoom =
          Math.min(camera.right - camera.left, camera.top - camera.bottom) / (2 * sphere.radius);
        controls.minZoom = fitZoom / 2;
        controls.maxZoom = Math.max(fitZoom, ORTHO_ZOOM_MAX_PX_PER_NM);
      }
      void controls.fitToSphere(sphere, enableTransition);
    }
  }, []);

  // keep the centering callback stable when layer opacity orvisibility changes
  const handleCentered = useCallback(({ boundingSphere }: { boundingSphere: Sphere }) => {
    setRadius(Math.max(boundingSphere.radius, 5));
  }, []);

  function initCamera(designRadius: number) {
    const controls = cameraControlsRef.current;
    const scene = sceneRef.current;
    if (!controls || !scene) {
      return;
    }

    // set the camera distance and clipping planes to something sensible
    const camera = controls.camera;
    if (camera instanceof OrthographicCamera) {
      const distance = designRadius * 2;
      void controls.dollyTo(distance, false);
      camera.far = Math.max(CAMERA_MIN_FAR_CLIP, distance + designRadius * 4);
    } else {
      controls.maxDistance = controls.getDistanceToFitSphere(designRadius) * 3;
      camera.near = Math.max(designRadius / 1000, STRAND_WIDTH_NM);
      camera.far = controls.maxDistance + designRadius * 5 + 20;
    }
    camera.updateProjectionMatrix();

    // fitToScreen updates the scene's world matrix
    fitToScreen(false);

    // keep the camera target near the design
    const sceneBox = new Box3().setFromObject(scene);
    const sizeVec = sceneBox.getSize(new Vector3());
    const diameter = Math.hypot(sizeVec.x, sizeVec.y, sizeVec.z);
    const center = sceneBox.getCenter(new Vector3());

    // Really long designs need extra flexibility in orthographic view for zoom to cursor
    if (camera instanceof OrthographicCamera) {
      sizeVec.y = Math.max(sizeVec.y, diameter / 8);
    }

    controls.setBoundary(
      new Box3(
        new Vector3(center.x - diameter, center.y - sizeVec.y * 2, center.z - diameter),
        new Vector3(center.x + diameter, center.y + sizeVec.y * 2, center.z + diameter),
      ),
    );

    controls.update(0);
    setCameraReady(true);
  }

  function zoomBy(factor = 1) {
    const controls = cameraControlsRef.current;
    if (controls) {
      if (orthographic) {
        void controls.zoomTo(controls.camera.zoom / factor, true);
      } else {
        const isAtOrbit =
          controls.getSpherical(new Spherical()).radius <= controls.minDistance + EPSILON;

        // Allow infinity dolly with zoom button
        if (isAtOrbit && factor < 1) {
          const step = controls.minDistance * (1 - factor);

          const camera = controls.camera;
          const direction = new Vector3(0, 0, 0.5)
            .unproject(camera)
            .sub(camera.position)
            .normalize();
          const target = controls.getTarget(new Vector3()).addScaledVector(direction, step);
          void controls.moveTo(target.x, target.y, target.z, true);
        } else {
          void controls.dollyTo(controls.distance * factor, true);
        }
      }
    }
  }

  useImperativeHandle(ref, () => ({
    fitToScreen,
    zoomIn: () => zoomBy(2 / 3),
    zoomOut: () => zoomBy(3 / 2),
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return () => {};
    }

    const onWheel = (e: WheelEvent) => {
      let delta = normaliseWheelDelta(e);
      e.stopPropagation();
      e.preventDefault();

      const controls = cameraControlsRef.current;
      if (controls) {
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        const isAtOrbit =
          controls.getSpherical(new Spherical()).radius <= controls.minDistance + EPSILON;

        if (!orthographic && delta < 0 && isAtOrbit) {
          const step = controls.minDistance * (1 - Math.pow(0.95, -delta * controls.dollySpeed));

          const camera = controls.camera;
          const direction = new Vector3(x, y, 0.5)
            .unproject(camera)
            .sub(camera.position)
            .normalize();
          const target = controls.getTarget(new Vector3()).addScaledVector(direction, step);
          void controls.dollyMoveTo(target.x, target.y, target.z);
        } else {
          if (orthographic) {
            delta *= 6;
          }
          controls.zoomAtCursor(delta, x, y);
        }
      }

      invalidate();
    };

    canvas.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => canvas.removeEventListener("wheel", onWheel, { capture: true });
  }, [orthographic]);

  // Disable the right click context menu appearing when user pans outside of the 3D canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return () => {};
    }

    let isRightPan = false;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2 && e.target === canvas) {
        isRightPan = true;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (isRightPan) {
        e.preventDefault();
        isRightPan = false;
      }
    };

    window.addEventListener("pointerdown", onPointerDown, { capture: true });
    window.addEventListener("contextmenu", onContextMenu, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("contextmenu", onContextMenu, { capture: true });
    };
  }, []);

  const SKY_COLOUR = "lavender";
  const GROUND_COLOUR = new Color(SKY_COLOUR).multiplyScalar(0.1);

  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <Canvas
        ref={canvasRef}
        camera={viewCamera}
        frameloop="demand"
        onPointerMove={() => invalidate()}
        raycaster={{ params: RAYCAST_PARAMS }}
        style={{ visibility: cameraReady ? "visible" : "hidden" }}
      >
        <Transparency />
        <hemisphereLight args={[SKY_COLOUR, GROUND_COLOUR, 1.0]} />
        <directionalLight position={[0, 1, 0]} color={SKY_COLOUR} intensity={1.5} />
        <ambientLight intensity={1.5} color="white" />
        <group position-y={-0.5}>
          <CameraControls
            ref={cameraControlsRef}
            impl={CustomCameraControls}
            makeDefault
            enabled
            dollySpeed={0.75}
            dollyToCursor
            minDistance={10}
            mouseButtons-wheel={CustomCameraControls.ACTION.NONE}
          />
          <CameraSetup radius={radius} onInitialize={initCamera} />
          <Center top ref={sceneRef} onCentered={handleCentered}>
            <DesignScene opacity={opacity} />
            <SliceMarkers />
          </Center>
          {radius !== null && <Ground radius={radius} />}
        </group>
        {/* axis widget */}
        <GizmoHelper alignment="bottom-left" margin={[80, 80]} renderPriority={2}>
          <GizmoViewport axisColors={["red", "olivedrab", "blue"]} labelColor="white" />
        </GizmoHelper>
      </Canvas>
      {cameraReady && <SpacerHeatmapLegend />}
      <LoadingOverlay visible={!cameraReady} />
    </div>
  );
}

// this "component" doesn't render anything!
// it's here because `useThree()` only works inside `<Canvas>` and to move
// this logic out of `<ThreeDView>`
function CameraSetup({
  radius,
  onInitialize,
}: {
  radius: number | null;
  onInitialize: (radius: number) => void;
}) {
  const defaultControls = useThree((state) => state.controls);
  const get = useThree((state) => state.get);
  const initialize = useEffectEvent(onInitialize);
  const initializedControls = useRef<CustomCameraControls | null>(null);

  useLayoutEffect(() => {
    if (!defaultControls || radius === null) {
      return;
    }

    const {
      controls,
      camera,
      size: { width, height },
    } = get();
    if (!(controls instanceof CustomCameraControls) || !width || !height) {
      return;
    }
    if (controls.camera !== camera || initializedControls.current === controls) {
      return;
    }

    if (camera instanceof OrthographicCamera) {
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
    } else {
      camera.aspect = width / height;
    }

    initialize(radius);
    initializedControls.current = controls;
  }, [defaultControls, radius, get]);

  return null;
}

// widen strands hitbox
const LINE_HOVER_THRESHOLD_NM = 3;

const RAYCAST_PARAMS: RaycasterParameters = {
  Mesh: {},
  Line: { threshold: 1 },
  LOD: {},
  Points: { threshold: 1 },
  Sprite: {},
  Line2: { threshold: LINE_HOVER_THRESHOLD_NM },
};

// default strand colours when the design does not provide one
const SCAFFOLD_COLOUR = "blue";
const STAPLE_COLOUR = "red";
// strand under the pointer when hover labels are on
const HOVER_COLOUR = "gold";

// strand diameter in nm. world units rather than pixels so that strands shrink as
// you zoom out: adjacent crossovers are one base (0.34 nm) apart and must stay distinct,
// so this must stay comfortably below 0.34
const STRAND_WIDTH_NM = 0.25;

// thickness of the parts of a strand that pass through a deleted base
const DELETION_WIDTH_NM = 0.1;
const INSERT_RADIUS_NM = 0.2;

// 3' end arrowhead dimension
const ARROW_RADIUS_NM = 0.2;
const ARROW_LENGTH_NM = 1.5 * RISE_PER_BASE;

const CAP_RECESSION = 0.01;

// draws current design according to the selected view mode
//   none selected: filled helices (cylinders)
//   scaffold: faint helices + scaffold strands
//   staples:  faint helices + staple strands
function DesignScene({ opacity }: { opacity: OpacitySettings }) {
  const design = useProject((state) => state.project.design);
  const visibleStrandTypes = useEphemeralStore((s) => s.visibleStrandTypes);

  const heatmapOn = useEphemeralStore((s) => s.stapleSpacerHeatmap);
  const baseColours = useSelectedColours();
  const heatmap = useMemo(
    () => (heatmapOn ? stapleSpacerHeatmap(design, baseColours) : null),
    [design, heatmapOn, baseColours],
  );

  const strands = design.strands.filter((s) => {
    const strandOpacity = s.type === "scaffold" ? opacity.scaffolds : opacity.staples;
    return visibleStrandTypes.has(s.type) && strandOpacity > 0;
  });

  // only label for when we have more than 1 scaffold
  const scaffoldCount = design.strands.filter((s) => s.type === "scaffold").length;
  const labelScaffolds = scaffoldCount > 1;

  return (
    <>
      {/* only solid when no strands are drawn */}
      <Helices design={design} opacity={opacity.cylinders} />
      {strands.map((strand) => (
        <StrandLine
          key={strand.id}
          design={design}
          strand={strand}
          hoverLabel={labelScaffolds && strand.type === "scaffold"}
          heatmap={strand.type === "staple" ? heatmap : null}
          opacity={strand.type === "scaffold" ? opacity.scaffolds : opacity.staples}
        />
      ))}
    </>
  );
}

// one cylinder per helix
function Helices({ design, opacity }: { design: Design; opacity: number }) {
  const intervals = useMemo(() => helixIntervals(design), [design]);

  return design.helices.flatMap((helix) => {
    const runs = intervals.get(helix.id) ?? [];
    const origin = helixOrigin(design.lattice, helix.row, helix.col);

    return runs.map(({ start, end }) => {
      const length = (end - start + 1) * RISE_PER_BASE - 2 * CAP_RECESSION;
      const zCentre = indexToZ((start + end + 1) / 2);

      return (
        <mesh
          key={`${helix.id}-${start}`}
          visible={opacity > 0}
          position={[origin.x, origin.y, origin.z + zCentre]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[HELIX_RADIUS, HELIX_RADIUS, length, 64]} />
          <meshStandardMaterial
            color="#448ec0"
            roughness={0.8}
            transparent={opacity < 1}
            opacity={opacity}
            depthWrite={opacity === 1}
          />
        </mesh>
      );
    });
  });
}

// Merges consecutive segments along a straight section of a helix into one segment.
// Crossover jumps are kept as they are, and deletion segments are never merged with normal ones.
function mergeStraightSegments(segments: StrandSegment[]): StrandSegment[] {
  const merged: StrandSegment[] = [];

  for (const segment of segments) {
    const prev = merged[merged.length - 1];
    const continuesPrev =
      prev !== undefined &&
      !prev.isJump &&
      !segment.isJump &&
      prev.isDeletion === segment.isDeletion &&
      Math.abs(prev.to.x - segment.from.x) < EPSILON &&
      Math.abs(prev.to.y - segment.from.y) < EPSILON &&
      Math.abs(prev.to.z - segment.from.z) < EPSILON &&
      Math.abs(segment.from.x - segment.to.x) < EPSILON &&
      Math.abs(segment.from.y - segment.to.y) < EPSILON &&
      (prev.to.z - prev.from.z) * (segment.to.z - segment.from.z) > 0;

    if (continuesPrev) {
      merged[merged.length - 1] = { ...prev, to: segment.to };
    } else {
      merged.push(segment);
    }
  }

  return merged;
}

// one cylinder per strand (built from its individual segments)
// crossovers are the segments between the end of one domain and the start of the next
// hoverLabel: highlight the strand under the pointer and show its id next to the pointer
// heatmap: colour each crossover by its spacer length and the rest of the strand as 0
function StrandLine({
  design,
  strand,
  hoverLabel,
  heatmap,
  opacity,
}: {
  design: Design;
  strand: Strand;
  hoverLabel: boolean;
  heatmap: SpacerHeatmap | null;
  opacity: number;
}) {
  const { segments, insertedPoints, threePrimeEnd } = useMemo(() => {
    const geometry = strandSegments(design, strand);
    return { ...geometry, segments: mergeStraightSegments(geometry.segments) };
  }, [design, strand]);
  const [hovered, setHovered] = useState(false);
  // the label follows the pointer: moving the anchor group avoids a react re-render per move
  const labelAnchor = useRef<Group>(null);
  useCursor(hovered && hoverLabel);

  const baseColour =
    heatmap !== null
      ? spacerColour(heatmap, 0)
      : (strand.colour ?? (strand.type === "scaffold" ? SCAFFOLD_COLOUR : STAPLE_COLOUR));
  const colour = hovered && hoverLabel ? HOVER_COLOUR : baseColour;

  const onPointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    moveAnchor(labelAnchor.current, e);
    setHovered(true);
  }, []);
  const onPointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    moveAnchor(labelAnchor.current, e);
  }, []);
  const onPointerOut = useCallback(() => setHovered(false), []);

  const line = (
    <StrandSegments
      segments={segments}
      colour={colour}
      heatmap={heatmap}
      opacity={opacity}
      onPointerOver={hoverLabel ? onPointerOver : undefined}
      onPointerMove={hoverLabel ? onPointerMove : undefined}
      onPointerOut={hoverLabel ? onPointerOut : undefined}
    />
  );

  const dots = insertedPoints.map(({ x, y, z }) => (
    <StrandMesh
      key={`${x},${y},${z}`}
      position={[x, y, z]}
      colour={colour}
      opacity={opacity}
      onPointerOver={hoverLabel ? onPointerOver : undefined}
      onPointerMove={hoverLabel ? onPointerMove : undefined}
      onPointerOut={hoverLabel ? onPointerOut : undefined}
    >
      <sphereGeometry args={[INSERT_RADIUS_NM, 16, 16]} />
    </StrandMesh>
  ));

  const arrow = (
    <ThreePrimeArrow strand={strand} end={threePrimeEnd} colour={colour} opacity={opacity} />
  );

  if (!hoverLabel) {
    return (
      <>
        {line}
        {dots}
        {arrow}
      </>
    );
  }

  return (
    <>
      {line}
      {dots}
      {arrow}
      <group ref={labelAnchor}>{hovered && <HoverTag>Scaffold {strand.id}</HoverTag>}</group>
    </>
  );
}

// draws a strand's segments as one tube. segments through a deleted base are thinner
// heatmap: colour each crossover by its spacer length and the rest as 0
function StrandSegments({
  segments,
  colour,
  heatmap,
  opacity,
  onPointerOver,
  onPointerMove,
  onPointerOut,
}: {
  segments: StrandSegment[];
  colour: string | number;
  heatmap: SpacerHeatmap | null;
  opacity: number;
  onPointerOver: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
  onPointerMove: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
  onPointerOut: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
}) {
  // flat xyz of both ends of every segment + the radius of each segment
  // we stringify this so it can be used as a memo key
  const shapeKey = useMemo(
    () =>
      JSON.stringify({
        positions: segments.flatMap(({ from, to }) => [from.x, from.y, from.z, to.x, to.y, to.z]),
        radii: segments.map((s) => (s.isDeletion ? DELETION_WIDTH_NM : STRAND_WIDTH_NM) / 2),
      }),
    [segments],
  );

  const heatmapColours = useMemo(() => {
    if (heatmap === null) return undefined;

    const cache = new Map<number, number[]>();
    return segments.flatMap(({ crossover }) => {
      const spacerLength = crossover?.spacer.length ?? 0;
      let rgb = cache.get(spacerLength);
      if (rgb === undefined) {
        rgb = new Color(spacerColour(heatmap, spacerLength)).toArray();
        cache.set(spacerLength, rgb);
      }
      return [...rgb, ...rgb];
    });
  }, [segments, heatmap]);

  // corners are rounded off, tapering where a deletion meets a crossover
  const mesh = useMemo(() => {
    const { positions, radii }: { positions: number[]; radii: number[] } = JSON.parse(shapeKey);
    return strandTubeGeometry(positions, radii);
  }, [shapeKey]);
  const geometry = mesh?.geometry;

  // update segment colours when heatmap colours change
  useLayoutEffect(() => {
    if (!mesh || !heatmapColours) {
      return;
    }
    const { geometry: colouredGeometry, ranges } = mesh;
    let rgb = colouredGeometry.getAttribute("color");
    if (!rgb) {
      rgb = new Float32BufferAttribute(
        new Float32Array(colouredGeometry.getAttribute("position").count * 3),
        3,
      );
      colouredGeometry.setAttribute("color", rgb);
    }
    const segmentColour = new Color();
    for (const { start, count, colourOffset } of ranges) {
      segmentColour.fromArray(heatmapColours, colourOffset);
      for (let i = start; i < start + count; i++) {
        rgb.setXYZ(i, segmentColour.r, segmentColour.g, segmentColour.b);
      }
    }
    rgb.needsUpdate = true;
  }, [mesh, heatmapColours]);

  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) {
    return null;
  }

  return (
    <StrandMesh
      position={[0, 0, 0]}
      colour={heatmapColours ? "white" : colour}
      vertexColours={heatmapColours !== undefined}
      opacity={opacity}
      onPointerOver={onPointerOver}
      onPointerMove={onPointerMove}
      onPointerOut={onPointerOut}
    >
      <primitive object={geometry} attach="geometry" />
    </StrandMesh>
  );
}

// a mesh that is part of a strand (cylinder, insert dot, 3' arrow)
function StrandMesh({
  position,
  rotation,
  colour,
  vertexColours = false,
  opacity,
  onPointerOver,
  onPointerMove,
  onPointerOut,
  children,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  colour: string | number;
  vertexColours?: boolean;
  opacity: number;
  onPointerOver?: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
  onPointerMove?: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
  onPointerOut?: ((e: ThreeEvent<PointerEvent>) => void) | undefined;
  children: ReactNode;
}) {
  const materialRef = useRef<MeshStandardMaterial>(null);
  useLayoutEffect(() => {
    if (materialRef.current) {
      materialRef.current.vertexColors = vertexColours;
      materialRef.current.needsUpdate = true;
    }
  }, [vertexColours]);

  return (
    <mesh
      position={position}
      rotation={rotation}
      onPointerOver={onPointerOver}
      onPointerMove={onPointerMove}
      onPointerOut={onPointerOut}
    >
      {children}
      <meshStandardMaterial
        ref={materialRef}
        color={colour}
        roughness={0.65}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

// legend for the staple spacer heatmap, pinned to the corner of the view
function SpacerHeatmapLegend() {
  const design = useProject((state) => state.project.design);
  const shown = useEphemeralStore(
    (s) => s.stapleSpacerHeatmap && s.visibleStrandTypes.has("staple"),
  );
  const baseColours = useSelectedColours();
  const heatmap = useMemo(
    () => (shown ? stapleSpacerHeatmap(design, baseColours) : null),
    [design, shown, baseColours],
  );

  if (heatmap === null) return null;

  // ColourScale needs unique colours, and neighbouring shades of a very long scale can
  // round to the same hex value
  const legendColours = [...new Set(heatmap.colours)];
  const colorScale: ColourScaleType = { name: "3d_view", colours: legendColours };

  return (
    <div
      className="pointer-events-none absolute top-2 right-2 mt-[var(--three-d-view-bar-overlap,0px)] flex h-56 flex-col rounded-md border border-gray-300 bg-white/85 px-3 pt-2"
      aria-label="Spacer heatmap legend"
    >
      <span className="text-sm font-[450]">Spacers</span>
      <div className="flex min-h-0 flex-1">
        <ColourScale colourScale={colorScale} min={0} max={heatmap.max} />
      </div>
    </div>
  );
}

function moveAnchor(anchor: Group | null, e: ThreeEvent<PointerEvent>) {
  if (anchor?.parent) {
    anchor.parent.worldToLocal(anchor.position.copy(e.point));
  }
}

// black tag floating just above the pointer naming whatever is hovered
function HoverTag({ children }: { children: ReactNode }) {
  return (
    <Html style={{ pointerEvents: "none", transform: "translate(25%, 0%)" }} zIndexRange={[0, 0]}>
      <div className="rounded bg-black px-3 py-1 text-sm font-[450] whitespace-nowrap text-white">
        {children}
      </div>
    </Html>
  );
}

// end: the last base of the strand that is not deleted
function ThreePrimeArrow({
  strand,
  end,
  colour,
  opacity,
}: {
  strand: Strand;
  end: Point3D | null;
  colour: string | number;
  opacity: number;
}) {
  if (strand.circular || end === null) return null;

  const { x, y, z } = end;
  const forward = strand.domains[strand.domains.length - 1].forward;

  const direction = forward ? Z_DIRECTION : -Z_DIRECTION;
  const centreZ = z + direction * (ARROW_LENGTH_NM / 2);

  return (
    <StrandMesh
      position={[x, y, centreZ]}
      rotation={[direction * (Math.PI / 2), 0, 0]}
      colour={colour}
      opacity={opacity}
    >
      <coneGeometry args={[ARROW_RADIUS_NM, ARROW_LENGTH_NM, 16]} />
    </StrandMesh>
  );
}

// outlines one square per slice that has a crossover in a visible orientation on a visible
// strand type,
// perpendicular to the helices at the slice's base index
function SliceMarkers() {
  const history = useProjectHistory();
  const design = useProject((state) => state.project.design);
  const orientations = useEphemeralStore((s) => s.visibleSliceOrientations);
  const slices = useMemo(() => computeSlices(design), [design]);
  const bounds = useMemo(() => designBounds(design), [design]);

  const strandTypes = useEphemeralStore((s) => s.visibleStrandTypes);
  const sliceOpacity = useEphemeralStore((s) => s.sliceOpacity);
  const visible = useMemo(
    () => visibleSlices(slices, orientations, strandTypes),
    [slices, orientations, strandTypes],
  );
  const visibleIdxs = useMemo(() => new Set(visible.map((slice) => slice.index)), [visible]);
  const selectFilter = useCallback(
    (objects: Object3D[]) => objects.filter((obj) => visibleIdxs.has(obj.userData.sliceIndex)),
    [visibleIdxs],
  );

  function selectSlices(objects: Object3D[]) {
    const selectedSlices = new Set<number>(
      selectFilter(objects).map((obj) => obj.userData.sliceIndex),
    );
    const crossoverIds = new Set(
      visible
        .filter((slice) => selectedSlices.has(slice.index))
        .flatMap((slice) => slice.crossovers.map((crossover) => crossover.crossoverId)),
    );
    const { selectedCrossovers } = useEphemeralStore.getState();
    useEphemeralStore.setState({
      selectedSlices,
      selectedCrossovers: new Set([...selectedCrossovers].filter((id) => crossoverIds.has(id))),
    });
  }

  // fully transparent markers must not be hoverable or selectable
  if (sliceOpacity === 0) {
    return null;
  }

  return (
    <Select
      multiple
      box
      filter={selectFilter}
      isSelected={(object) =>
        useEphemeralStore.getState().selectedSlices.has(object.userData.sliceIndex)
      }
      beginGesture={history.beginGesture}
      onChange={selectSlices}
      onChangePointerUp={selectSlices}
      selectionKey={(object: Object3D) => object.userData.sliceIndex}
    >
      {visible.map((slice) => (
        <SliceMarker key={slice.index} slice={slice} bounds={bounds} opacity={sliceOpacity} />
      ))}
    </Select>
  );
}

// a faintly filled square with an outline, naming its slice next to the pointer on hover
function SliceMarker({
  slice,
  bounds,
  opacity,
}: {
  slice: Slice;
  bounds: Bounds2D;
  opacity: number;
}) {
  const [hovered, setHovered] = useState(false);
  // the label follows the pointer: moving the anchor group avoids a react re-render per move
  const labelAnchor = useRef<Group>(null);
  // boolean selector: this marker re-renders only when its own membership changes
  const selected = useEphemeralStore((s) => s.selectedSlices.has(slice.index));
  useCursor(hovered);

  const z = indexToZ(slice.index + 1);
  const { botLeftCorner: lo, topRightCorner: hi } = bounds;
  const width = hi.x - lo.x;
  const height = hi.y - lo.y;
  const cx = lo.x + width / 2;
  const cy = lo.y + height / 2;
  const corners: [number, number, number][] = [
    [lo.x, lo.y, z],
    [hi.x, lo.y, z],
    [hi.x, hi.y, z],
    [lo.x, hi.y, z],
    [lo.x, lo.y, z], // close the loop
  ];
  const colour = selected ? "red" : hovered ? "orangered" : "orange";

  return (
    <group>
      <mesh
        position={[cx, cy, z]}
        userData={{ sliceIndex: slice.index }}
        onPointerOver={(e) => {
          e.stopPropagation();
          moveAnchor(labelAnchor.current, e);
          setHovered(true);
        }}
        onPointerMove={(e) => moveAnchor(labelAnchor.current, e)}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color={colour}
          transparent
          opacity={(selected ? 0.3 : hovered ? 0.5 : 0.12) * opacity}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <Line
        points={corners}
        color={colour}
        lineWidth={selected ? 4 : hovered ? 3.7 : 2}
        transparent
        opacity={opacity}
        userData={{ sliceIndex: slice.index }}
        onPointerOver={(e) => {
          e.stopPropagation();
          moveAnchor(labelAnchor.current, e);
          setHovered(true);
        }}
        onPointerMove={(e) => moveAnchor(labelAnchor.current, e)}
        onPointerOut={() => setHovered(false)}
        dashed={selected}
      />
      <group ref={labelAnchor}>
        {hovered && <HoverTag>Slice {sliceLabel(slice.index)}</HoverTag>}
      </group>
    </group>
  );
}

function Ground({ radius }: { radius: number }) {
  const gridConfig = {
    cellSize: 1,
    cellThickness: 0.5,
    cellColor: "#c0c0c0",
    sectionSize: 10,
    sectionThickness: 1,
    sectionColor: "#8d8db6",
    fadeDistance: (radius + 10) * 1.5,
    fadeStrength: 0.75,
    fadeFrom: 0,
    followCamera: false,
    infiniteGrid: true,
  };
  // we need a large pane for the ground to fade out in a circle
  return <Grid position={[0, -0.5, 0]} args={[10, 10]} {...gridConfig} />;
}
