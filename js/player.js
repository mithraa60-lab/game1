import { GRID } from "./levels.js";

const MOVEMENT_KEYS = Object.freeze({
  w: { x: 0, y: -1 },
  arrowup: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  arrowdown: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  arrowleft: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
  arrowright: { x: 1, y: 0 }
});

export class Player {
  constructor(spawnCell) {
    this.x = spawnCell.x + 0.5;
    this.y = spawnCell.y + 0.5;
    this.radius = 0.18;
    this.speed = 3.2;
    this.acceleration = 18;
    this.velocityX = 0;
    this.velocityY = 0;
    this.facing = 1;
    this.walkPhase = 0;
    this.isMoving = false;
    this.collided = false;
    this.keys = new Set();
    this.route = [];
  }

  setKey(key, pressed) {
    if (!MOVEMENT_KEYS[key]) return false;
    if (pressed) {
      this.keys.add(key);
      this.route = [];
    } else {
      this.keys.delete(key);
    }
    return true;
  }

  clearInput() {
    this.keys.clear();
    this.velocityX = 0;
    this.velocityY = 0;
    this.isMoving = false;
  }

  stop() {
    this.clearInput();
    this.route = [];
  }

  moveToCell(column, row, obstacles) {
    if (
      column < 0 ||
      column >= GRID.columns ||
      row < 0 ||
      row >= GRID.rows ||
      this.isBlocked(column, row, obstacles)
    ) {
      return false;
    }

    const start = { x: Math.floor(this.x), y: Math.floor(this.y) };
    const startKey = this.cellKey(start.x, start.y);
    const goalKey = this.cellKey(column, row);
    const previous = new Map([[startKey, null]]);
    const queue = [start];
    let queueIndex = 0;

    while (queueIndex < queue.length && !previous.has(goalKey)) {
      const current = queue[queueIndex];
      queueIndex += 1;
      const currentKey = this.cellKey(current.x, current.y);
      const fromX = currentKey === startKey ? this.x : current.x + 0.5;
      const fromY = currentKey === startKey ? this.y : current.y + 0.5;
      for (const [xOffset, yOffset] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = current.x + xOffset;
        const y = current.y + yOffset;
        const key = this.cellKey(x, y);
        if (
          x < 0 ||
          x >= GRID.columns ||
          y < 0 ||
          y >= GRID.rows ||
          previous.has(key) ||
          this.isBlocked(x, y, obstacles) ||
          !this.canTraverse(fromX, fromY, x + 0.5, y + 0.5, obstacles)
        ) {
          continue;
        }
        previous.set(key, this.cellKey(current.x, current.y));
        queue.push({ x, y });
      }
    }

    if (!previous.has(goalKey)) return false;

    const route = [];
    let key = goalKey;
    while (key !== startKey) {
      const [x, y] = key.split(",").map(Number);
      route.push({ x: x + 0.5, y: y + 0.5 });
      key = previous.get(key);
    }

    this.clearInput();
    this.route = route.reverse();
    return true;
  }

  update(deltaSeconds, obstacles) {
    this.collided = false;
    if (deltaSeconds <= 0) return false;
    const delta = Math.min(deltaSeconds, 0.05);
    const input = this.readInput();

    if (input.x !== 0 || input.y !== 0) {
      const magnitude = Math.hypot(input.x, input.y);
      const targetVelocityX = (input.x / magnitude) * this.speed;
      const targetVelocityY = (input.y / magnitude) * this.speed;
      this.velocityX = this.approach(this.velocityX, targetVelocityX, this.acceleration * delta);
      this.velocityY = this.approach(this.velocityY, targetVelocityY, this.acceleration * delta);
      this.facing = input.x === 0 ? this.facing : Math.sign(input.x);
      this.moveBy(this.velocityX * delta, this.velocityY * delta, obstacles);
    } else if (this.route.length > 0) {
      this.velocityX = 0;
      this.velocityY = 0;
      this.followRoute(delta, obstacles);
    } else {
      this.velocityX = this.approach(this.velocityX, 0, this.acceleration * delta);
      this.velocityY = this.approach(this.velocityY, 0, this.acceleration * delta);
      this.moveBy(this.velocityX * delta, this.velocityY * delta, obstacles);
    }

    return this.collided;
  }

  readInput() {
    let x = 0;
    let y = 0;
    for (const key of this.keys) {
      x += MOVEMENT_KEYS[key].x;
      y += MOVEMENT_KEYS[key].y;
    }
    return { x, y };
  }

  followRoute(delta, obstacles) {
    const waypoint = this.route[0];
    const xDistance = waypoint.x - this.x;
    const yDistance = waypoint.y - this.y;
    const distance = Math.hypot(xDistance, yDistance);
    const travel = this.speed * delta;

    if (distance <= travel) {
      this.moveBy(xDistance, yDistance, obstacles);
      if (!this.collided) this.route.shift();
      return;
    }

    this.facing = xDistance === 0 ? this.facing : Math.sign(xDistance);
    this.moveBy((xDistance / distance) * travel, (yDistance / distance) * travel, obstacles);
    if (this.collided) this.route = [];
  }

  moveBy(deltaX, deltaY, obstacles) {
    const maxDistance = Math.max(Math.abs(deltaX), Math.abs(deltaY));
    const steps = Math.max(1, Math.ceil(maxDistance / (this.radius * 0.45)));
    const stepX = deltaX / steps;
    const stepY = deltaY / steps;
    const previousX = this.x;
    const previousY = this.y;

    for (let step = 0; step < steps; step += 1) {
      const nextX = this.x + stepX;
      if (this.canOccupy(nextX, this.y, obstacles)) {
        this.x = nextX;
      } else {
        this.collided = true;
        this.velocityX = 0;
      }

      const nextY = this.y + stepY;
      if (this.canOccupy(this.x, nextY, obstacles)) {
        this.y = nextY;
      } else {
        this.collided = true;
        this.velocityY = 0;
      }
    }

    const distance = Math.hypot(this.x - previousX, this.y - previousY);
    this.isMoving = distance > 0.001;
    if (this.isMoving) this.walkPhase += distance * 10;
  }

  canOccupy(x, y, obstacles) {
    if (
      x - this.radius < 0 ||
      x + this.radius > GRID.columns ||
      y - this.radius < 0 ||
      y + this.radius > GRID.rows
    ) {
      return false;
    }

    for (const obstacle of obstacles) {
      const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + (obstacle.width || 1)));
      const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + (obstacle.height || 1)));
      const xDistance = x - closestX;
      const yDistance = y - closestY;
      if (xDistance * xDistance + yDistance * yDistance < this.radius * this.radius) return false;
    }
    return true;
  }

  isBlocked(x, y, obstacles) {
    return !this.canOccupy(x + 0.5, y + 0.5, obstacles);
  }

  canTraverse(startX, startY, endX, endY, obstacles) {
    const distance = Math.hypot(endX - startX, endY - startY);
    const steps = Math.max(1, Math.ceil(distance / (this.radius * 0.45)));
    for (let step = 1; step <= steps; step += 1) {
      const progress = step / steps;
      const x = startX + (endX - startX) * progress;
      const y = startY + (endY - startY) * progress;
      if (!this.canOccupy(x, y, obstacles)) return false;
    }
    return true;
  }

  cellKey(x, y) {
    return `${x},${y}`;
  }

  approach(current, target, amount) {
    if (current < target) return Math.min(current + amount, target);
    return Math.max(current - amount, target);
  }
}
