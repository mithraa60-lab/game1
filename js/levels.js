export const GRID = Object.freeze({ columns: 9, rows: 7 });

export const LEVELS = Object.freeze([
  {
    name: "First Contact",
    emitter: { x: 0, y: 5, direction: "right" },
    receiver: { x: 8, y: 1 },
    mirrors: [
      { x: 3, y: 5, slash: false },
      { x: 3, y: 1, slash: false },
      { x: 6, y: 4, slash: true }
    ]
  },
  {
    name: "Cold Current",
    emitter: { x: 0, y: 1, direction: "right" },
    receiver: { x: 8, y: 5 },
    mirrors: [
      { x: 3, y: 1, slash: true },
      { x: 3, y: 5, slash: true },
      { x: 6, y: 3, slash: false }
    ]
  },
  {
    name: "Final Alignment",
    emitter: { x: 0, y: 3, direction: "right" },
    receiver: { x: 8, y: 5 },
    mirrors: [
      { x: 2, y: 3, slash: true },
      { x: 2, y: 5, slash: true },
      { x: 6, y: 2, slash: false }
    ]
  }
]);

const DIRECTIONS = Object.freeze({
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  up: { x: 0, y: -1 }
});

const REFLECTIONS = Object.freeze({
  slash: Object.freeze({ right: "up", up: "right", left: "down", down: "left" }),
  backslash: Object.freeze({ right: "down", down: "right", left: "up", up: "left" })
});

export function traceBeam(level) {
  const mirrors = new Map(level.mirrors.map((mirror) => [`${mirror.x},${mirror.y}`, mirror]));
  const cells = [];
  const visited = new Set();
  let x = level.emitter.x;
  let y = level.emitter.y;
  let direction = level.emitter.direction;

  for (let step = 0; step < GRID.columns * GRID.rows * 4; step += 1) {
    const vector = DIRECTIONS[direction];
    x += vector.x;
    y += vector.y;
    if (x < 0 || x >= GRID.columns || y < 0 || y >= GRID.rows) break;

    cells.push({ x, y });
    if (x === level.receiver.x && y === level.receiver.y) {
      return { cells, hit: true };
    }

    const mirror = mirrors.get(`${x},${y}`);
    if (mirror) {
      const state = `${x},${y},${direction}`;
      if (visited.has(state)) break;
      visited.add(state);
      direction = REFLECTIONS[mirror.slash ? "slash" : "backslash"][direction];
    }
  }

  return { cells, hit: false };
}
