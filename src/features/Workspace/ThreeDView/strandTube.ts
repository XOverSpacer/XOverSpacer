import { BufferGeometry, Float32BufferAttribute, Quaternion, Vector3 } from "three";

const RADIAL_SEGMENTS = 12; // sides in tube's cross section
const MAX_BEND_STEP = Math.PI / 12; // largest angle each step in a bend can turn by
const POINT_EPSILON = 1e-6; // smallest acceptable error in position for point equality (nm)
const ANGLE_EPSILON = 1e-3; // smallest acceptable error in angle for angle equality (rad)

interface Segment {
  from: Vector3;
  to: Vector3;
  direction: Vector3;
  length: number;
  radius: number;
  colourOffset: number;
}

// a rounded corner between two segments that meet at an angle
interface Bend {
  centre: Vector3; // centre that bend bends around
  axis: Vector3;
  angle: number;
  trim: number; // length cut off from each segment to make space for the arc
  fromRadius: number; // tube radius going into the bend
  toRadius: number; // tube radius coming out of the bend
  slope: number; // change in tube radius per nm travelled around the bend
}

// flush: the segments ends already line up
// null: the segments do not meet
type Join = Bend | "flush" | null;

export interface StrandTube {
  geometry: BufferGeometry;
  ranges: { start: number; count: number; colourOffset: number }[];
}

function isBend(join: Join): join is Bend {
  return join !== null && join !== "flush";
}

function joinBetween(a: Segment, b: Segment): Join {
  // not same point
  if (a.to.distanceTo(b.from) > POINT_EPSILON) {
    return null;
  }

  // facing same way
  const angle = a.direction.angleTo(b.direction);
  if (angle < ANGLE_EPSILON) {
    return "flush";
  }

  // facing opposite ways
  if (angle > Math.PI - ANGLE_EPSILON) {
    return null;
  }

  // the centreline bends with a radius equal to the width of the thicker segment
  const bendRadius = 2 * Math.max(a.radius, b.radius);
  const tan = Math.tan(angle / 2);
  const trim = Math.min(bendRadius * tan, a.length / 2, b.length / 2);
  const inward = b.direction.clone().sub(a.direction).normalize();

  return {
    centre: a.to.clone().addScaledVector(inward, trim / Math.sin(angle / 2)),
    axis: a.direction.clone().cross(b.direction).normalize(),
    angle,
    trim,
    fromRadius: a.radius,
    toRadius: b.radius,
    slope: (b.radius - a.radius) / ((trim / tan) * angle),
  };
}

function perpendicularTo(direction: Vector3): Vector3 {
  const other = Math.abs(direction.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  return new Vector3().crossVectors(direction, other).normalize();
}

/**
 * builds a tube from a list of segments
 * corners are rounded off for smooth joining
 * bends are split halfway for each of its segments (for colouring)
 * when segments of different radii meet at a corner i.e. deletion vs crossover,
 * the bend tapers from one to the other
 *
 * positions: xyz coords of both ends of each segment
 * radii: tube radius of each segment
 */
export function strandTubeGeometry(positions: number[], radii: number[]): StrandTube | null {
  const segments: Segment[] = [];

  for (let i = 0; i < positions.length; i += 6) {
    const from = new Vector3().fromArray(positions, i);
    const to = new Vector3().fromArray(positions, i + 3);

    const direction = to.clone().sub(from);
    const length = direction.length();

    if (length === 0) {
      continue;
    }

    segments.push({
      from,
      to,
      direction: direction.divideScalar(length),
      length,
      radius: radii[i / 6],
      colourOffset: i,
    });
  }

  if (segments.length === 0) {
    return null;
  }

  // joins[i] connects segment i and (i+1)%n --> handles circular strands
  const count = segments.length;
  const joins = segments.map((segment, i) => joinBetween(segment, segments[(i + 1) % count]));

  const vertices: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const ranges: StrandTube["ranges"] = [];

  const rotation = new Quaternion();
  const point = new Vector3();
  const normal = new Vector3();
  const vertexCount = () => vertices.length / 3;

  // normal vector to plane of the cross section
  let frame = perpendicularTo(segments[0].direction);

  segments.forEach((segment, i) => {
    const { direction, radius } = segment;
    const previous = segments[(i + count - 1) % count];
    const next = segments[(i + 1) % count];

    const startJoin = joins[(i + count - 1) % count];
    const endJoin = joins[i];

    const startBend = isBend(startJoin) ? startJoin : null;
    const endBend = isBend(endJoin) ? endJoin : null;

    if (i > 0) {
      if (startBend) {
        frame.applyAxisAngle(startBend.axis, startBend.angle);
      } else if (startJoin === null) {
        frame = perpendicularTo(direction);
      }
    }

    const side = new Vector3().crossVectors(direction, frame);
    const spokes = Array.from({ length: RADIAL_SEGMENTS }, (_, j) => {
      const theta = (j / RADIAL_SEGMENTS) * Math.PI * 2;
      return frame.clone().multiplyScalar(Math.cos(theta)).addScaledVector(side, Math.sin(theta));
    });

    const start = segment.from.clone().addScaledVector(direction, startBend?.trim ?? 0);
    const end = segment.to.clone().addScaledVector(direction, -(endBend?.trim ?? 0));
    const firstVertex = vertexCount();

    // adds one cross-section, optionally swung around a bend by `turn` radians
    // progress -- how far around the bend the cross-section is (0 to 1)
    let rings = 0;
    const addRing = (centre: Vector3, bend?: Bend, turn = 0, progress = 0) => {
      let ringRadius = radius;
      let slope = 0;
      if (bend) {
        rotation.setFromAxisAngle(bend.axis, turn);
        ringRadius = bend.fromRadius + (bend.toRadius - bend.fromRadius) * progress;
        slope = bend.slope;
      }

      for (const spoke of spokes) {
        // a tapering surface leans towards its thin end
        normal.copy(spoke).addScaledVector(direction, -slope).normalize();
        point.copy(centre).addScaledVector(spoke, ringRadius);

        if (bend) {
          normal.applyQuaternion(rotation);
          point.sub(bend.centre).applyQuaternion(rotation).add(bend.centre);
        }

        vertices.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
      }
      rings++;
    };

    // second half of the bend coming into this segment
    if (startBend) {
      const steps = Math.ceil(startBend.angle / 2 / MAX_BEND_STEP);
      for (let k = steps; k >= 1; k--) {
        addRing(start, startBend, (-startBend.angle / 2) * (k / steps), 1 - k / steps / 2);
      }
    }
    addRing(start);

    // the bends at either end can use up the whole segment
    if (start.distanceTo(end) > POINT_EPSILON) {
      addRing(end);
    }

    // first half of the bend going out of this segment
    if (endBend) {
      const steps = Math.ceil(endBend.angle / 2 / MAX_BEND_STEP);
      for (let k = 1; k <= steps; k++) {
        addRing(end, endBend, (endBend.angle / 2) * (k / steps), k / steps / 2);
      }
    }

    for (let ring = 0; ring + 1 < rings; ring++) {
      const a = firstVertex + ring * RADIAL_SEGMENTS;
      const b = a + RADIAL_SEGMENTS;
      for (let j = 0; j < RADIAL_SEGMENTS; j++) {
        const nextSpoke = (j + 1) % RADIAL_SEGMENTS;
        indices.push(a + j, a + nextSpoke, b + j, a + nextSpoke, b + nextSpoke, b + j);
      }
    }

    // flat cap over an end that nothing joins onto
    const addCap = (centre: Vector3, facing: 1 | -1) => {
      const hub = vertexCount();
      vertices.push(centre.x, centre.y, centre.z);
      normals.push(direction.x * facing, direction.y * facing, direction.z * facing);

      for (const spoke of spokes) {
        point.copy(centre).addScaledVector(spoke, radius);
        vertices.push(point.x, point.y, point.z);
        normals.push(direction.x * facing, direction.y * facing, direction.z * facing);
      }

      for (let j = 0; j < RADIAL_SEGMENTS; j++) {
        const current = hub + 1 + j;
        const nextSpoke = hub + 1 + ((j + 1) % RADIAL_SEGMENTS);

        if (facing === 1) {
          indices.push(hub, current, nextSpoke);
        } else {
          indices.push(hub, nextSpoke, current);
        }
      }
    };

    if (startJoin === null || (startJoin === "flush" && previous.radius < radius)) {
      addCap(start, -1);
    }

    if (endJoin === null || (endJoin === "flush" && next.radius < radius)) {
      addCap(end, 1);
    }

    ranges.push({
      start: firstVertex,
      count: vertexCount() - firstVertex,
      colourOffset: segment.colourOffset,
    });
  });

  const geometry = new BufferGeometry();

  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return { geometry, ranges };
}
