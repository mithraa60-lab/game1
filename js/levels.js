export const GRID = Object.freeze({ columns: 9, rows: 7 });

export const LEVELS = Object.freeze([
  {
    name: "First Contact",
    accent: "98, 229, 245",
    environment: "calibration",
    parMoves: 1,
    challenge: "WARM-UP // ONE REFLECTION",
    objective: "Turn the lower mirror to guide cyan E1 upward into the receiver.",
    hints: [
      "Start with the mirror directly in E1's path near the lower-left.",
      "Rotate that mirror once. Its new angle sends the beam up to the receiver."
    ],
    emitters: [
      { x: 0, y: 5, direction: "right" },
      { x: 0, y: 3, direction: "right" },
      { x: 8, y: 5, direction: "left" }
    ],
    receiver: { x: 3, y: 1 },
    mirrors: [
      { x: 3, y: 5, slash: false },
      { x: 6, y: 1, slash: false },
      { x: 6, y: 4, slash: true }
    ]
  },
  {
    name: "Cold Current",
    accent: "112, 160, 255",
    environment: "cryo",
    parMoves: 2,
    challenge: "TIMED // TWO REFLECTIONS IN 01:15",
    objective: "Route cyan E1 into the lower receiver within 75 seconds. Time drone movement around the shifting pylons.",
    timeLimitSeconds: 75,
    hints: [
      "You have 75 seconds. The center and right-side pylons move continuously, blocking the drone and auxiliary beams.",
      "The upper mirror must bend E1 down toward the second mirror.",
      "Turn the lower mirror so the downward beam reflects right."
    ],
    emitters: [
      { x: 0, y: 1, direction: "right" },
      { x: 0, y: 3, direction: "right" },
      { x: 8, y: 3, direction: "left" }
    ],
    receiver: { x: 8, y: 5 },
    mirrors: [
      { x: 3, y: 1, slash: true },
      { x: 3, y: 5, slash: true },
      { x: 6, y: 3, slash: false }
    ],
    movingObstacles: [
      {
        id: "sweep-pylon",
        axis: "x",
        centerX: 2.1,
        centerY: 3.5,
        min: 1.55,
        max: 5.4,
        width: 0.56,
        height: 0.62,
        speed: 0.72,
        direction: 1
      },
      {
        id: "lift-pylon",
        axis: "y",
        centerX: 7.5,
        centerY: 3.2,
        min: 2.25,
        max: 4.55,
        width: 0.56,
        height: 0.56,
        speed: 0.48,
        direction: -1
      }
    ]
  },
  {
    name: "Final Alignment",
    accent: "182, 146, 255",
    environment: "prism",
    parMoves: 3,
    challenge: "EXPERT // THREE REFLECTIONS",
    objective: "Link three mirrors across the lower lane to reach the upper receiver.",
    hints: [
      "The first mirror should redirect E1 down into the lower lane.",
      "The second mirror must turn the beam right toward the far mirror.",
      "Rotate the far mirror so it sends the beam up into the receiver."
    ],
    emitters: [
      { x: 0, y: 3, direction: "right" },
      { x: 0, y: 1, direction: "right" },
      { x: 8, y: 3, direction: "left" }
    ],
    receiver: { x: 6, y: 0 },
    mirrors: [
      { x: 2, y: 3, slash: true },
      { x: 2, y: 5, slash: true },
      { x: 6, y: 5, slash: false }
    ]
  },
  {
    name: "Prismatic Vault",
    accent: "255, 174, 104",
    environment: "vault",
    parMoves: 4,
    challenge: "ELITE // FOUR REFLECTIONS",
    objective: "Chain four mirrors to send E1 through the vault and into the receiver.",
    hints: [
      "The first mirror sends E1 up from the lower-left lane.",
      "Use the upper-left mirror to turn the beam across the room.",
      "The upper-right mirror should send the beam down.",
      "Turn the lower-right mirror to aim E1 right into the receiver."
    ],
    emitters: [
      { x: 0, y: 5, direction: "right" },
      { x: 0, y: 1, direction: "right" },
      { x: 8, y: 3, direction: "left" }
    ],
    receiver: { x: 8, y: 5 },
    mirrors: [
      { x: 2, y: 5, slash: false },
      { x: 2, y: 2, slash: false },
      { x: 6, y: 2, slash: true },
      { x: 6, y: 5, slash: true }
    ]
  },
  {
    name: "Harmonic Convergence",
    accent: "101, 218, 237",
    environment: "prism",
    parMoves: 6,
    challenge: "SYNCHRONIZATION // THREE CHANNELS",
    objective: "Route E1, E2, and E3 through advanced mirror paths. All three assigned receivers must glow simultaneously to unlock the gate.",
    hints: [
      "E1: set the lower-left and mid-left mirrors to '/' to route upward, then right into R1.",
      "E2: set both mirrors in column 4 to '\\' to route downward, then right into R2.",
      "E3: set the upper-right and lower-right mirrors to '/' to route down, then left into R3.",
      "Each receiver is assigned to one beam channel. All three must be lit at once; a wrong channel does not count."
    ],
    emitters: [
      { x: 0, y: 5, direction: "right" },
      { x: 0, y: 1, direction: "right" },
      { x: 8, y: 3, direction: "left" }
    ],
    receivers: [
      { id: "R1", x: 7, y: 2, emitterIndex: 0, color: "105, 237, 255" },
      { id: "R2", x: 7, y: 4, emitterIndex: 1, color: "130, 152, 255" },
      { id: "R3", x: 3, y: 5, emitterIndex: 2, color: "211, 151, 255" }
    ],
    mirrors: [
      { x: 2, y: 5, slash: false },
      { x: 2, y: 2, slash: false },
      { x: 3, y: 1, slash: true },
      { x: 3, y: 4, slash: true },
      { x: 6, y: 3, slash: false },
      { x: 6, y: 5, slash: false }
    ]
  }
]);

const DIRECTIONS = Object.freeze({
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  up: { x: 0, y: -1 }
});

const EPSILON = 1e-7;
const MIRROR_HALF_LENGTH = 0.195;

function levelEmitters(level) {
  return level.emitters || [level.emitter];
}

function levelReceivers(level) {
  return level.receivers || [level.receiver];
}

function cross(first, second) {
  return first.x * second.y - first.y * second.x;
}

function raySegmentDistance(origin, direction, first, second) {
  const segment = { x: second.x - first.x, y: second.y - first.y };
  const offset = { x: first.x - origin.x, y: first.y - origin.y };
  const denominator = cross(direction, segment);
  if (Math.abs(denominator) < EPSILON) return Infinity;

  const distance = cross(offset, segment) / denominator;
  const segmentPosition = cross(offset, direction) / denominator;
  if (distance <= EPSILON || segmentPosition < -EPSILON || segmentPosition > 1 + EPSILON) return Infinity;
  return distance;
}

function rayBoxDistance(origin, direction, box) {
  let entry = -Infinity;
  let exit = Infinity;
  for (const axis of ["x", "y"]) {
    const minimum = box[axis];
    const size = axis === "x" ? box.width ?? 1 : box.height ?? 1;
    const maximum = minimum + size;
    if (Math.abs(direction[axis]) < EPSILON) {
      if (origin[axis] < minimum || origin[axis] > maximum) return Infinity;
      continue;
    }

    const first = (minimum - origin[axis]) / direction[axis];
    const second = (maximum - origin[axis]) / direction[axis];
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
  }

  if (exit < -EPSILON || entry > exit + EPSILON) return Infinity;
  if (entry > EPSILON) return entry;
  if (entry >= -EPSILON && exit > EPSILON) return 0;
  return Infinity;
}

function wallDistance(origin, direction) {
  let distance = Infinity;
  if (direction.x > EPSILON) distance = Math.min(distance, (GRID.columns - origin.x) / direction.x);
  if (direction.x < -EPSILON) distance = Math.min(distance, (0 - origin.x) / direction.x);
  if (direction.y > EPSILON) distance = Math.min(distance, (GRID.rows - origin.y) / direction.y);
  if (direction.y < -EPSILON) distance = Math.min(distance, (0 - origin.y) / direction.y);
  return distance;
}

function mirrorAngle(mirror) {
  return Number.isFinite(mirror.angle)
    ? mirror.angle
    : (mirror.slash ? -Math.PI / 4 : Math.PI / 4);
}

function reflectedDirection(direction, mirror) {
  const angle = mirrorAngle(mirror);
  const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
  const projection = 2 * (direction.x * normal.x + direction.y * normal.y);
  let x = direction.x - projection * normal.x;
  let y = direction.y - projection * normal.y;
  if (Math.abs(x) < EPSILON) x = 0;
  if (Math.abs(y) < EPSILON) y = 0;
  const magnitude = Math.hypot(x, y);
  return { x: x / magnitude, y: y / magnitude };
}

function appendTraversedCells(cells, origin, endpoint) {
  const distance = Math.hypot(endpoint.x - origin.x, endpoint.y - origin.y);
  const steps = Math.max(1, Math.ceil(distance * 2));
  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    const x = origin.x + (endpoint.x - origin.x) * progress;
    const y = origin.y + (endpoint.y - origin.y) * progress;
    const column = Math.max(0, Math.min(GRID.columns - 1, Math.floor(x)));
    const row = Math.max(0, Math.min(GRID.rows - 1, Math.floor(y)));
    const previous = cells[cells.length - 1];
    if (!previous || previous.x !== column || previous.y !== row) cells.push({ x: column, y: row });
  }
}

export function traceBeam(level, emitter = levelEmitters(level)[0], obstacles = level.obstacles || []) {
  const cells = [{ x: emitter.x, y: emitter.y }];
  const path = [{ x: emitter.x + 0.5, y: emitter.y + 0.5 }];
  const visited = new Set();
  const emitters = levelEmitters(level);
  const initialDirection = DIRECTIONS[emitter.direction];
  if (!initialDirection) throw new Error(`Unknown emitter direction: ${emitter.direction}`);
  let origin = path[0];
  let direction = initialDirection;
  let ignoreSource = true;

  const finish = (hitType, hitObject = null) => ({
    cells: cells.slice(1),
    path,
    hit: hitType === "receiver",
    hitType,
    hitObject,
    emitter
  });

  for (let interaction = 0; interaction < GRID.columns * GRID.rows * 4; interaction += 1) {
    let nearest = {
      distance: wallDistance(origin, direction),
      type: "wall",
      object: null
    };

    for (let index = 0; index < level.mirrors.length; index += 1) {
      const mirror = level.mirrors[index];
      const angle = mirrorAngle(mirror);
      const center = { x: mirror.x + 0.5, y: mirror.y + 0.5 };
      const tangent = { x: Math.cos(angle) * MIRROR_HALF_LENGTH, y: Math.sin(angle) * MIRROR_HALF_LENGTH };
      const distance = raySegmentDistance(
        origin,
        direction,
        { x: center.x - tangent.x, y: center.y - tangent.y },
        { x: center.x + tangent.x, y: center.y + tangent.y }
      );
      if (distance < nearest.distance) nearest = { distance, type: "mirror", object: mirror, index };
    }

    for (const object of [
      ...emitters.filter((candidate) => !ignoreSource || candidate !== emitter).map((candidate) => ({
        type: "emitter",
        object: candidate
      })),
      ...levelReceivers(level).map((receiver) => ({ type: "receiver", object: receiver })),
      ...obstacles.map((obstacle) => ({ type: "obstacle", object: obstacle }))
    ]) {
      const distance = rayBoxDistance(origin, direction, object.object);
      if (distance < nearest.distance) nearest = { distance, ...object };
    }

    const endpoint = {
      x: origin.x + direction.x * nearest.distance,
      y: origin.y + direction.y * nearest.distance
    };
    appendTraversedCells(cells, origin, endpoint);
    if (nearest.distance > EPSILON) path.push(endpoint);
    if (nearest.type !== "mirror") return finish(nearest.type, nearest.object);

    const directionKey = `${nearest.index}:${Math.round(Math.atan2(direction.y, direction.x) * 1e7)}`;
    if (visited.has(directionKey)) return finish("loop", nearest.object);
    visited.add(directionKey);
    direction = reflectedDirection(direction, nearest.object);
    origin = endpoint;
    ignoreSource = false;
  }

  return finish("loop");
}

export function traceBeams(level, obstacles = level.obstacles || []) {
  return levelEmitters(level).map((emitter) => traceBeam(level, emitter, obstacles));
}
