import { GRID } from "./levels.js";

const COLORS = {
  text: "#dce8f8",
  muted: "#6d7b94",
  grid: "rgba(120, 150, 190, 0.095)",
  cyan: "#62e5f5",
  blue: "#5887ff",
};

const BEAM_COLORS = ["#69edff", "#8298ff", "#d397ff"];

export class Renderer {
  constructor(canvas, particleCanvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.particleCanvas = particleCanvas;
    this.particleContext = particleCanvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.particleWidth = 0;
    this.particleHeight = 0;
    this.dpr = 1;
    this.layout = null;
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.particles = Array.from({ length: 92 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.55 + Math.random() * 1.3,
      drift: 0.003 + Math.random() * 0.01,
      phase: Math.random() * Math.PI * 2
    }));
    this.roomMotes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.55 + Math.random() * 1.1,
      drift: 0.001 + Math.random() * 0.004,
      phase: Math.random() * Math.PI * 2
    }));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resizeObserver.observe(particleCanvas);
    this.resize();
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    this.width = bounds.width;
    this.height = bounds.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.layout = this.createLayout();

    this.particleWidth = window.innerWidth;
    this.particleHeight = window.innerHeight;
    this.particleCanvas.width = Math.round(this.particleWidth * this.dpr);
    this.particleCanvas.height = Math.round(this.particleHeight * this.dpr);
    this.particleContext.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  createLayout() {
    const horizontalMargin = Math.min(120, this.width * 0.13);
    const verticalMargin = Math.min(66, this.height * 0.13);
    const cell = Math.min(
      (this.width - horizontalMargin * 2) / GRID.columns,
      (this.height - verticalMargin * 2) / GRID.rows
    );
    const boardWidth = cell * GRID.columns;
    const boardHeight = cell * GRID.rows;
    return {
      cell,
      left: (this.width - boardWidth) / 2,
      top: (this.height - boardHeight) / 2,
      boardWidth,
      boardHeight
    };
  }

  render(game, time) {
    this.drawParticles(time);
    if (!this.layout) return;
    const context = this.context;
    context.clearRect(0, 0, this.width, this.height);

    if (game.state === "title") {
      this.drawGrid();
      this.drawTitle();
      return;
    }

    this.drawRoom(game, time);
    this.drawSecurityGate(game, time);
    this.drawGrid();
    this.drawMovingObstacleTracks(game, time);
    const gateOpen = game.state === "opening" || game.state === "complete";
    const beamCharged = game.state === "detecting" || gateOpen;
    game.beams.forEach((beam, index) => this.drawBeam(beam, beamCharged, time, index));
    game.level.emitters.forEach((emitter, index) => this.drawEmitter(emitter, time, index));
    game.getReceivers().forEach((receiver) => {
      const active = game.isReceiverActive(receiver);
      this.drawReceiver(
        receiver,
        active,
        time,
        game.state === "detecting" ? game.detectionProgress : Number(active),
        game.state === "detecting"
      );
    });
    this.drawMovingObstacles(game, time);
    game.level.mirrors.forEach((mirror, index) => {
      const dragging = game.drag && game.drag.index === index && game.drag.moved;
      this.drawMirror(mirror, index === game.selectedMirror, time, dragging ? 0.3 : 1);
    });
    if (game.drag && game.drag.moved && game.drag.preview) {
      const mirror = game.level.mirrors[game.drag.index];
      this.drawMirror(
        { ...mirror, x: game.drag.preview.x, y: game.drag.preview.y },
        true,
        time,
        0.88,
        game.drag.preview.valid
      );
    }
    this.drawPlayer(game.player, time);
    this.drawSignalCinematic(game, time);

    if (game.state === "paused") this.drawOverlay("SYSTEM PAUSED", "Resume when you're ready");
    if (game.state === "failed") {
      this.drawOverlay("TIME EXPIRED", "Retry Cold Current to restore the countdown.");
    }
    if (game.state === "complete") {
      this.drawOverlay(
        game.isFinalLevel ? "SIGNAL UNLOCKED" : "ALIGNMENT COMPLETE",
        game.isFinalLevel ? "All sectors are online" : "Receiver connection established",
        game,
        time
      );
    }
    if (game.state === "transition-out" || game.state === "transition-in") {
      this.drawTransitionOverlay(game);
    }
  }

  drawRoom(game, time) {
    const context = this.context;
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const floorY = this.height * 0.76;
    const pulse = this.reduceMotion ? 0.5 : 0.5 + Math.sin(time * 0.0012) * 0.5;
    const accent = game.level.accent || "98, 229, 245";

    context.save();
    const wall = context.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, "#111b2a");
    wall.addColorStop(0.52, "#0b1423");
    wall.addColorStop(1, "#0a1422");
    context.fillStyle = wall;
    context.fillRect(0, 0, this.width, floorY);

    const centralGlow = context.createRadialGradient(
      this.width * 0.5,
      this.height * 0.46,
      8,
      this.width * 0.5,
      this.height * 0.46,
      this.width * 0.56
    );
    centralGlow.addColorStop(0, `rgba(${accent}, ${0.08 + pulse * 0.08})`);
    centralGlow.addColorStop(1, `rgba(${accent}, 0)`);
    context.fillStyle = centralGlow;
    context.fillRect(0, 0, this.width, floorY);

    const floor = context.createLinearGradient(0, floorY, 0, this.height);
    floor.addColorStop(0, "#101c2a");
    floor.addColorStop(0.18, "#0a1421");
    floor.addColorStop(1, "#080f19");
    context.fillStyle = floor;
    context.fillRect(0, floorY, this.width, this.height - floorY);
    context.strokeStyle = `rgba(${accent}, ${0.18 + pulse * 0.16})`;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, floorY);
    context.lineTo(this.width, floorY);
    context.stroke();

    this.drawRoomArchitecture(floorY, pulse, accent);
    this.drawFloorGrid(floorY, accent);
    this.drawRoomConsole(17, this.height * 0.35, Math.min(88, left - 38), cell, pulse, accent, "POWER");
    this.drawRoomConsole(
      this.width - Math.min(88, this.width - left - boardWidth - 38) - 17,
      this.height * 0.35,
      Math.min(88, this.width - left - boardWidth - 38),
      cell,
      pulse,
      accent,
      "LOCK"
    );
    this.drawRoomMotes(time, floorY, accent);
    this.drawBoardFrame(left, top, boardWidth, boardHeight, cell, pulse, accent);
    this.drawStageElements(game, time);
    context.restore();
  }

  drawRoomArchitecture(floorY, pulse, accent) {
    const context = this.context;
    const braceY = Math.min(39, floorY * 0.16);
    const lightWidth = Math.min(this.width * 0.42, 320);

    context.save();
    context.fillStyle = "rgba(4, 9, 17, 0.35)";
    context.fillRect(0, 0, this.width, braceY);
    context.strokeStyle = "rgba(105, 132, 166, 0.24)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, braceY);
    context.lineTo(this.width, braceY);
    context.moveTo(0, braceY * 0.42);
    context.lineTo(this.width, braceY * 0.42);
    context.stroke();

    for (let index = 0; index <= 8; index += 1) {
      const x = (this.width / 8) * index;
      context.strokeStyle = index === 0 || index === 8
        ? "rgba(118, 151, 185, 0.22)"
        : "rgba(100, 126, 158, 0.075)";
      context.beginPath();
      context.moveTo(x, braceY);
      context.lineTo(x, floorY);
      context.stroke();
    }

    const stripX = (this.width - lightWidth) / 2;
    const stripGlow = context.createLinearGradient(stripX, 0, stripX + lightWidth, 0);
    stripGlow.addColorStop(0, `rgba(${accent}, 0)`);
    stripGlow.addColorStop(0.5, `rgba(${accent}, ${0.42 + pulse * 0.36})`);
    stripGlow.addColorStop(1, `rgba(${accent}, 0)`);
    context.shadowColor = `rgba(${accent}, 0.8)`;
    context.shadowBlur = 12 + pulse * 10;
    context.fillStyle = stripGlow;
    context.fillRect(stripX, braceY * 0.42, lightWidth, 2);
    context.shadowBlur = 0;

    for (const x of [18, this.width - 23]) {
      const lightAlpha = 0.28 + pulse * 0.38;
      context.fillStyle = `rgba(${accent}, ${lightAlpha * 0.32})`;
      context.fillRect(x, braceY + 13, 5, Math.max(35, floorY - braceY - 30));
      context.fillStyle = `rgba(${accent}, ${lightAlpha})`;
      context.shadowColor = `rgba(${accent}, 0.8)`;
      context.shadowBlur = 10 + pulse * 6;
      context.fillRect(x + 1.5, braceY + 18, 2, Math.max(12, floorY - braceY - 42));
      context.shadowBlur = 0;
    }
    context.restore();
  }

  drawFloorGrid(floorY, accent) {
    const context = this.context;
    const floorHeight = this.height - floorY;
    context.save();
    context.strokeStyle = "rgba(114, 147, 181, 0.12)";
    context.lineWidth = 1;
    for (let index = -4; index <= 4; index += 1) {
      const edgeX = this.width / 2 + index * this.width * 0.19;
      context.beginPath();
      context.moveTo(this.width / 2, floorY);
      context.lineTo(edgeX, this.height);
      context.stroke();
    }

    for (const factor of [0.2, 0.43, 0.72, 1]) {
      const y = floorY + floorHeight * factor * factor;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(this.width, y);
      context.stroke();
    }

    const floorGlow = context.createLinearGradient(0, floorY, 0, floorY + floorHeight * 0.4);
    floorGlow.addColorStop(0, `rgba(${accent}, 0.12)`);
    floorGlow.addColorStop(1, "rgba(15, 29, 45, 0)");
    context.fillStyle = floorGlow;
    context.fillRect(0, floorY, this.width, floorHeight * 0.4);
    context.restore();
  }

  drawRoomConsole(x, y, width, cell, pulse, accent, label) {
    if (width < 45) return;
    const context = this.context;
    const height = Math.max(68, cell * 1.48);
    context.save();
    context.fillStyle = "rgba(8, 15, 26, 0.82)";
    context.strokeStyle = "rgba(118, 147, 181, 0.3)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, width, height, 5);
    context.fill();
    context.stroke();

    context.fillStyle = "#18283b";
    context.fillRect(x + 8, y + 10, width - 16, 3);
    context.fillStyle = `rgba(${accent}, ${0.46 + pulse * 0.4})`;
    context.shadowColor = `rgba(${accent}, 0.8)`;
    context.shadowBlur = 7;
    context.fillRect(x + 8, y + 10, Math.max(8, (width - 16) * 0.58), 3);
    context.shadowBlur = 0;

    context.fillStyle = "#71839a";
    context.font = '500 7px "DM Mono", Consolas, monospace';
    context.textAlign = "left";
    context.fillText(`${label} // 01`, x + 8, y + 27);
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = index === 0 ? `rgba(${accent}, ${0.6 + pulse * 0.35})` : "rgba(118, 143, 171, 0.35)";
      context.beginPath();
      context.arc(x + 10 + index * 10, y + 40, 2, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = "rgba(115, 145, 177, 0.22)";
    context.beginPath();
    context.moveTo(x + 8, y + 52);
    context.lineTo(x + width - 8, y + 52);
    context.stroke();
    context.fillStyle = "rgba(154, 174, 197, 0.42)";
    context.fillRect(x + 8, y + 59, Math.max(8, width * 0.38), 2);
    context.restore();
  }

  drawRoomMotes(time, floorY, accent) {
    const context = this.context;
    context.save();
    for (const mote of this.roomMotes) {
      const drift = this.reduceMotion ? 0 : (time * mote.drift) % 1;
      const sway = this.reduceMotion ? 0 : Math.sin(time * 0.0003 + mote.phase) * 4;
      const x = mote.x * this.width + sway;
      const y = ((mote.y + drift) % 1) * floorY;
      if (x > this.layout.left && x < this.layout.left + this.layout.boardWidth) continue;
      const alpha = this.reduceMotion ? 0.24 : 0.12 + (Math.sin(time * 0.001 + mote.phase) + 1) * 0.12;
      context.fillStyle = `rgba(${accent}, ${alpha})`;
      context.beginPath();
      context.arc(x, y, mote.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  drawBoardFrame(left, top, boardWidth, boardHeight, cell, pulse, accent) {
    const context = this.context;
    const padding = Math.max(8, cell * 0.17);
    const x = left - padding;
    const y = top - padding;
    const width = boardWidth + padding * 2;
    const height = boardHeight + padding * 2;
    context.save();
    context.fillStyle = "rgba(5, 11, 20, 0.44)";
    context.strokeStyle = "rgba(109, 146, 183, 0.3)";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, width, height, 7);
    context.fill();
    context.stroke();

    context.strokeStyle = `rgba(${accent}, ${0.32 + pulse * 0.42})`;
    context.lineWidth = 1.5;
    const corner = Math.min(19, cell * 0.4);
    for (const [cornerX, cornerY, directionX, directionY] of [
      [x, y, 1, 1],
      [x + width, y, -1, 1],
      [x, y + height, 1, -1],
      [x + width, y + height, -1, -1]
    ]) {
      context.beginPath();
      context.moveTo(cornerX + directionX * corner, cornerY);
      context.lineTo(cornerX, cornerY);
      context.lineTo(cornerX, cornerY + directionY * corner);
      context.stroke();
      context.fillStyle = "rgba(177, 201, 225, 0.46)";
      context.beginPath();
      context.arc(cornerX + directionX * 5, cornerY + directionY * 5, 1.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  drawStageElements(game, time) {
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const padding = Math.max(8, cell * 0.17);
    const startX = left + cell * 0.38;
    const endX = left + boardWidth - cell * 0.38;
    const stageCount = game.levelIndex + 2;
    const speed = 0.00016 + game.levelIndex * 0.000055;
    const phase = this.reduceMotion ? 0.2 : (time * speed) % 1;
    const context = this.context;

    context.save();
    context.lineWidth = 1;
    for (const [railY, offset] of [
      [top - padding * 0.55, 0],
      [top + boardHeight + padding * 0.55, 0.42]
    ]) {
      context.strokeStyle = `rgba(${game.level.accent}, 0.24)`;
      context.beginPath();
      context.moveTo(startX, railY);
      context.lineTo(endX, railY);
      context.stroke();

      for (let node = 0; node < stageCount; node += 1) {
        const nodeX = startX + ((node + 0.5) / stageCount) * (endX - startX);
        context.fillStyle = `rgba(${game.level.accent}, 0.42)`;
        context.beginPath();
        context.arc(nodeX, railY, Math.max(1.2, cell * 0.025), 0, Math.PI * 2);
        context.fill();
      }

      const beamX = startX + ((phase + offset) % 1) * (endX - startX);
      const beamGlow = context.createRadialGradient(beamX, railY, 0, beamX, railY, cell * 0.18);
      beamGlow.addColorStop(0, `rgba(${game.level.accent}, 0.86)`);
      beamGlow.addColorStop(1, `rgba(${game.level.accent}, 0)`);
      context.fillStyle = beamGlow;
      context.beginPath();
      context.arc(beamX, railY, cell * 0.18, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#e8fbff";
      context.beginPath();
      context.arc(beamX, railY, Math.max(1.5, cell * 0.035), 0, Math.PI * 2);
      context.fill();
    }

    if (game.level.environment === "vault") {
      const cornerSize = cell * 0.12;
      for (const cornerX of [left + cell * 0.22, left + boardWidth - cell * 0.22]) {
        for (const cornerY of [top - padding * 0.55, top + boardHeight + padding * 0.55]) {
          context.strokeStyle = `rgba(${game.level.accent}, 0.7)`;
          context.beginPath();
          context.moveTo(cornerX - cornerSize, cornerY);
          context.lineTo(cornerX, cornerY - cornerSize);
          context.lineTo(cornerX + cornerSize, cornerY);
          context.lineTo(cornerX, cornerY + cornerSize);
          context.closePath();
          context.stroke();
        }
      }
    }
    context.restore();
  }

  drawParticles(time) {
    const context = this.particleContext;
    context.clearRect(0, 0, this.particleWidth, this.particleHeight);
    const particles = [];
    for (const particle of this.particles) {
      const drift = this.reduceMotion ? 0 : time * particle.drift / 1000;
      const sway = this.reduceMotion ? 0 : Math.sin(time * 0.00018 + particle.phase) * 0.006;
      particles.push({
        x: ((particle.x + sway + 1) % 1) * this.particleWidth,
        y: ((particle.y + drift) % 1) * this.particleHeight,
        radius: particle.radius,
        alpha: this.reduceMotion ? 0.24 : 0.18 + (Math.sin(time * 0.001 + particle.phase) + 1) * 0.11
      });
    }

    const connectionDistance = 92;
    const connectionDistanceSquared = connectionDistance * connectionDistance;
    const buckets = new Map();
    particles.forEach((particle, index) => {
      const column = Math.floor(particle.x / connectionDistance);
      const row = Math.floor(particle.y / connectionDistance);
      const key = `${column},${row}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(index);
    });

    context.save();
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      const column = Math.floor(particle.x / connectionDistance);
      const row = Math.floor(particle.y / connectionDistance);
      for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
        for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
          const nearby = buckets.get(`${column + columnOffset},${row + rowOffset}`);
          if (!nearby) continue;
          for (const nextIndex of nearby) {
            if (nextIndex <= index) continue;
            const next = particles[nextIndex];
            const xDistance = particle.x - next.x;
            const yDistance = particle.y - next.y;
            const distanceSquared = xDistance * xDistance + yDistance * yDistance;
            if (distanceSquared > connectionDistanceSquared) continue;
            const distance = Math.sqrt(distanceSquared);
            context.strokeStyle = `rgba(98, 181, 218, ${(1 - distance / connectionDistance) * 0.1})`;
            context.lineWidth = 0.6;
            context.beginPath();
            context.moveTo(particle.x, particle.y);
            context.lineTo(next.x, next.y);
            context.stroke();
          }
        }
      }
    }
    for (const particle of particles) {
      context.fillStyle = `rgba(164, 221, 247, ${particle.alpha})`;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  drawGrid() {
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const context = this.context;
    context.save();
    const board = context.createLinearGradient(left, top, left, top + boardHeight);
    board.addColorStop(0, "rgba(7, 14, 24, 0.88)");
    board.addColorStop(1, "rgba(8, 16, 27, 0.94)");
    context.fillStyle = board;
    context.fillRect(left, top, boardWidth, boardHeight);
    context.strokeStyle = COLORS.grid;
    context.lineWidth = 1;
    for (let column = 0; column <= GRID.columns; column += 1) {
      const x = left + column * cell;
      context.beginPath();
      context.moveTo(x, top);
      context.lineTo(x, top + boardHeight);
      context.stroke();
    }
    for (let row = 0; row <= GRID.rows; row += 1) {
      const y = top + row * cell;
      context.beginPath();
      context.moveTo(left, y);
      context.lineTo(left + boardWidth, y);
      context.stroke();
    }
    context.restore();
  }

  drawTitle() {
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const centerX = left + boardWidth / 2;
    const centerY = top + boardHeight / 2;
    const context = this.context;
    context.save();
    context.textAlign = "center";
    context.fillStyle = "rgba(98, 229, 245, 0.08)";
    context.beginPath();
    context.arc(centerX, centerY, cell * 1.05, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgba(98, 229, 245, 0.35)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(centerX - cell * 1.5, centerY + cell * 0.9);
    context.lineTo(centerX - cell * 0.45, centerY - cell * 0.15);
    context.lineTo(centerX + cell * 0.55, centerY + cell * 0.85);
    context.stroke();
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = 18;
    context.fillStyle = COLORS.cyan;
    context.beginPath();
    context.arc(centerX - cell * 1.8, centerY + cell * 1.2, 4, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = COLORS.text;
    context.font = `600 ${Math.max(14, cell * 0.3)}px "Space Grotesk", sans-serif`;
    context.fillText("READY TO CONNECT", centerX, centerY + cell * 2.15);
    context.fillStyle = COLORS.muted;
    context.font = `400 ${Math.max(10, cell * 0.17)}px "DM Mono", monospace`;
    context.fillText("FIVE CIRCUITS // ONE SIGNAL", centerX, centerY + cell * 2.55);
    context.restore();
  }

  drawMovingObstacleTracks(game, time) {
    if (!game.movingObstacles || game.movingObstacles.length === 0) return;
    const { left, top, cell } = this.layout;
    const context = this.context;
    const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.004) + 1) * 0.5;

    context.save();
    for (const obstacle of game.movingObstacles) {
      const horizontal = obstacle.axis === "x";
      const firstX = left + (horizontal ? obstacle.min : obstacle.centerX) * cell;
      const firstY = top + (horizontal ? obstacle.centerY : obstacle.min) * cell;
      const lastX = left + (horizontal ? obstacle.max : obstacle.centerX) * cell;
      const lastY = top + (horizontal ? obstacle.centerY : obstacle.max) * cell;
      context.strokeStyle = `rgba(255, 190, 105, ${0.22 + pulse * 0.18})`;
      context.lineWidth = Math.max(2, cell * 0.05);
      context.setLineDash([cell * 0.12, cell * 0.1]);
      context.beginPath();
      context.moveTo(firstX, firstY);
      context.lineTo(lastX, lastY);
      context.stroke();
      context.setLineDash([]);

      for (const [x, y] of [[firstX, firstY], [lastX, lastY]]) {
        context.fillStyle = `rgba(255, 211, 144, ${0.48 + pulse * 0.4})`;
        context.beginPath();
        context.arc(x, y, Math.max(2, cell * 0.045), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
  }

  drawMovingObstacles(game, time) {
    if (!game.movingObstacles || game.movingObstacles.length === 0) return;
    const { left, top, cell } = this.layout;
    const context = this.context;
    const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.006) + 1) * 0.5;

    for (const obstacle of game.movingObstacles) {
      const x = left + obstacle.x * cell;
      const y = top + obstacle.y * cell;
      const width = obstacle.width * cell;
      const height = obstacle.height * cell;
      const centerX = x + width / 2;
      const centerY = y + height / 2;

      context.save();
      context.fillStyle = "rgba(1, 5, 12, 0.65)";
      context.beginPath();
      context.ellipse(centerX, centerY + height * 0.38, width * 0.72, height * 0.28, 0, 0, Math.PI * 2);
      context.fill();

      if (!this.reduceMotion && obstacle.speed > 0) {
        const trailLength = cell * (0.12 + obstacle.speed * 0.25);
        const trailOffset = (obstacle.axis === "x" ? width : height) * 0.46;
        const horizontal = obstacle.axis === "x";
        const farX = horizontal ? centerX - obstacle.direction * (trailOffset + trailLength) : centerX;
        const farY = horizontal ? centerY : centerY - obstacle.direction * (trailOffset + trailLength);
        const nearX = horizontal ? centerX - obstacle.direction * trailOffset : centerX;
        const nearY = horizontal ? centerY : centerY - obstacle.direction * trailOffset;
        const trail = context.createLinearGradient(farX, farY, nearX, nearY);
        trail.addColorStop(0, "rgba(255, 182, 94, 0)");
        trail.addColorStop(1, `rgba(255, 182, 94, ${0.22 + pulse * 0.2})`);
        context.strokeStyle = trail;
        context.lineWidth = Math.max(2, Math.min(width, height) * 0.28);
        context.lineCap = "round";
        context.shadowColor = "#ffb65e";
        context.shadowBlur = 7 + pulse * 5;
        context.beginPath();
        context.moveTo(farX, farY);
        context.lineTo(nearX, nearY);
        context.stroke();
        context.shadowBlur = 0;
      }

      const shell = context.createLinearGradient(x, y, x + width, y + height);
      shell.addColorStop(0, "#7b5940");
      shell.addColorStop(0.45, "#26364a");
      shell.addColorStop(1, "#111c2c");
      context.fillStyle = shell;
      context.strokeStyle = `rgba(255, 190, 105, ${0.62 + pulse * 0.32})`;
      context.lineWidth = Math.max(1, cell * 0.025);
      context.shadowColor = "#ffb65e";
      context.shadowBlur = 5 + pulse * 8;
      context.beginPath();
      context.roundRect(x, y, width, height, cell * 0.09);
      context.fill();
      context.stroke();
      context.shadowBlur = 0;

      context.fillStyle = `rgba(255, 195, 115, ${0.55 + pulse * 0.35})`;
      context.fillRect(x + width * 0.16, y + height * 0.15, width * 0.12, height * 0.7);
      context.fillRect(x + width * 0.72, y + height * 0.15, width * 0.12, height * 0.7);
      context.fillStyle = `rgba(213, 244, 255, ${0.62 + pulse * 0.32})`;
      context.beginPath();
      context.arc(centerX, centerY, Math.max(2, Math.min(width, height) * 0.13), 0, Math.PI * 2);
      context.fill();

      const direction = obstacle.direction;
      context.strokeStyle = `rgba(255, 232, 198, ${0.46 + pulse * 0.35})`;
      context.lineWidth = Math.max(1.2, cell * 0.03);
      context.beginPath();
      if (obstacle.axis === "x") {
        const arrowX = centerX + direction * width * 0.2;
        context.moveTo(arrowX - direction * width * 0.1, centerY);
        context.lineTo(arrowX + direction * width * 0.1, centerY);
        context.lineTo(arrowX + direction * width * 0.03, centerY - height * 0.11);
        context.moveTo(arrowX + direction * width * 0.1, centerY);
        context.lineTo(arrowX + direction * width * 0.03, centerY + height * 0.11);
      } else {
        const arrowY = centerY + direction * height * 0.2;
        context.moveTo(centerX, arrowY - direction * height * 0.1);
        context.lineTo(centerX, arrowY + direction * height * 0.1);
        context.lineTo(centerX - width * 0.11, arrowY + direction * height * 0.03);
        context.moveTo(centerX, arrowY + direction * height * 0.1);
        context.lineTo(centerX + width * 0.11, arrowY + direction * height * 0.03);
      }
      context.stroke();
      context.restore();
    }
  }

  drawBeam(beam, complete, time, beamIndex) {
    if (!beam || (beam.path ? beam.path.length < 2 : beam.cells.length === 0)) return;
    const { left, top, cell } = this.layout;
    const context = this.context;
    const color = BEAM_COLORS[beamIndex % BEAM_COLORS.length];
    const motionTime = this.reduceMotion ? 0 : time;
    const points = beam.path || [
      { x: beam.emitter.x + 0.5, y: beam.emitter.y + 0.5 },
      ...beam.cells.map((point) => ({ x: point.x + 0.5, y: point.y + 0.5 }))
    ];
    const segmentLengths = points.slice(1).map((point, index) => {
      const previous = points[index];
      return Math.hypot(point.x - previous.x, point.y - previous.y) * cell;
    });
    const pathLength = segmentLengths.reduce((total, length) => total + length, 0);
    if (pathLength <= 0) return;
    const strokePath = () => {
      context.beginPath();
      context.moveTo(left + points[0].x * cell, top + points[0].y * cell);
      points.slice(1).forEach((point) => {
        context.lineTo(left + point.x * cell, top + point.y * cell);
      });
      context.stroke();
    };

    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.globalAlpha = complete ? 0.5 : 0.32;
    context.strokeStyle = color;
    context.lineWidth = Math.max(9, cell * 0.3);
    context.shadowColor = color;
    context.shadowBlur = complete ? 26 : 20;
    strokePath();

    context.globalAlpha = complete ? 0.72 : 0.48;
    context.lineWidth = Math.max(4, cell * 0.14);
    context.shadowBlur = complete ? 19 : 14;
    strokePath();

    context.globalAlpha = 1;
    context.strokeStyle = complete ? "#f5ffff" : "#c2faff";
    context.lineWidth = Math.max(1.8, cell * 0.045);
    context.shadowColor = color;
    context.shadowBlur = 10;
    strokePath();

    context.strokeStyle = color;
    context.lineWidth = Math.max(1.2, cell * 0.027);
    context.shadowBlur = 4;
    context.setLineDash([cell * 0.07, cell * 0.18]);
    context.lineDashOffset = -((motionTime / 24 + beamIndex * cell * 0.3) % (cell * 0.25));
    strokePath();
    context.setLineDash([]);

    for (let particleIndex = 0; particleIndex < 9; particleIndex += 1) {
      let progress = (motionTime * (0.075 + particleIndex * 0.001) + particleIndex * cell * 0.92 + beamIndex * cell * 0.55) % pathLength;
      let segmentIndex = 0;
      while (segmentIndex < segmentLengths.length - 1 && progress > segmentLengths[segmentIndex]) {
        progress -= segmentLengths[segmentIndex];
        segmentIndex += 1;
      }
      const segmentProgress = progress / segmentLengths[segmentIndex];
      const start = points[segmentIndex];
      const end = points[segmentIndex + 1];
      const particleX = left + (start.x + (end.x - start.x) * segmentProgress) * cell;
      const particleY = top + (start.y + (end.y - start.y) * segmentProgress) * cell;
      const shimmer = this.reduceMotion ? 0.5 : (Math.sin(time * 0.012 + particleIndex * 1.7) + 1) * 0.5;
      context.globalAlpha = this.reduceMotion ? 0.82 : 0.65 + (Math.sin(time * 0.009 + particleIndex) + 1) * 0.17;
      context.fillStyle = shimmer > 0.78 ? "#ffffff" : color;
      context.shadowColor = color;
      context.shadowBlur = 8 + shimmer * 10;
      context.beginPath();
      context.arc(
        particleX,
        particleY,
        cell * (particleIndex % 3 === 0 ? 0.055 + shimmer * 0.025 : 0.035 + shimmer * 0.015),
        0,
        Math.PI * 2
      );
      context.fill();
    }

    if (beam.hitType === "receiver" || beam.hitType === "obstacle" || beam.hitType === "emitter") {
      const endpoint = points[points.length - 1];
      const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.01 + beamIndex) + 1) * 0.5;
      const endpointX = left + endpoint.x * cell;
      const endpointY = top + endpoint.y * cell;
      context.globalAlpha = 0.28 + pulse * 0.28;
      context.strokeStyle = color;
      context.lineWidth = Math.max(1, cell * 0.025);
      context.shadowColor = color;
      context.shadowBlur = 10 + pulse * 12;
      context.beginPath();
      context.arc(endpointX, endpointY, cell * (0.12 + pulse * 0.1), 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  drawEmitter(emitter, time, emitterIndex) {
    const { left, top, cell } = this.layout;
    const x = left + (emitter.x + 0.5) * cell;
    const y = top + (emitter.y + 0.5) * cell;
    const context = this.context;
    const color = BEAM_COLORS[emitterIndex % BEAM_COLORS.length];
    const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.006 + emitterIndex * 1.8) + 1) * 0.5;

    context.save();
    context.fillStyle = "#132239";
    context.strokeStyle = "#41607e";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x - cell * 0.27, y - cell * 0.27, cell * 0.54, cell * 0.54, cell * 0.1);
    context.fill();
    context.stroke();

    context.strokeStyle = color;
    context.globalAlpha = 0.35 + pulse * 0.45;
    context.lineWidth = 1.25;
    context.beginPath();
    context.arc(x, y, cell * (0.15 + pulse * 0.06), 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    context.fillStyle = color;
    context.shadowColor = color;
    context.shadowBlur = 12 + pulse * 9;
    context.beginPath();
    context.arc(x, y, cell * 0.09, 0, Math.PI * 2);
    context.fill();
    context.restore();
    this.drawLabel(`E${emitterIndex + 1}`, x, y + cell * 0.48, "center");
  }

  drawReceiver(receiver, active, time, detectionProgress = 0, detecting = false) {
    const { left, top, cell } = this.layout;
    const x = left + (receiver.x + 0.5) * cell;
    const y = top + (receiver.y + 0.5) * cell;
    const context = this.context;
    const color = receiver.color || "98, 229, 245";
    const channelColor = `rgb(${color})`;
    const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.004) + 1) * 0.5;
    const brightness = active ? 0.7 + pulse * 0.3 : 0.18 + pulse * 0.12;
    context.save();
    const glow = context.createRadialGradient(x, y, 0, x, y, cell * (active ? 0.48 : 0.36));
    glow.addColorStop(0, `rgba(${color}, ${brightness * 0.34})`);
    glow.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, cell * (active ? 0.48 : 0.36), 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = active ? channelColor : `rgba(${color}, ${0.38 + pulse * 0.2})`;
    context.lineWidth = active ? 2.5 : 1.6;
    context.shadowColor = channelColor;
    context.shadowBlur = active ? 16 + pulse * 18 : 5 + pulse * 5;
    context.beginPath();
    context.arc(x, y, cell * (0.2 + pulse * 0.035), 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(x, y, cell * (0.075 + pulse * 0.025), 0, Math.PI * 2);
    context.fillStyle = active ? `rgba(216, 253, 255, ${brightness})` : `rgba(${color}, ${brightness})`;
    context.fill();
    if (detecting) {
      context.globalAlpha = 1 - detectionProgress * 0.72;
      context.strokeStyle = "#d9fdff";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(x, y, cell * (0.25 + detectionProgress * 0.2), 0, Math.PI * 2);
      context.stroke();
    }
    if (active) {
      for (let ring = 0; ring < 2; ring += 1) {
        const phase = this.reduceMotion ? 0.5 : (time * 0.0008 + ring * 0.5) % 1;
        context.globalAlpha = (1 - phase) * (detecting ? 0.42 : 0.24);
        context.strokeStyle = channelColor;
        context.lineWidth = Math.max(1, cell * 0.018);
        context.beginPath();
        context.arc(x, y, cell * (0.27 + phase * 0.24), 0, Math.PI * 2);
        context.stroke();
      }
      const orbitPhase = this.reduceMotion ? 0.5 : time * 0.0015;
      for (let spark = 0; spark < 3; spark += 1) {
        const angle = orbitPhase + spark * (Math.PI * 2 / 3);
        context.globalAlpha = 0.72;
        context.fillStyle = "#f3ffff";
        context.shadowColor = channelColor;
        context.shadowBlur = 8;
        context.beginPath();
        context.arc(
          x + Math.cos(angle) * cell * 0.3,
          y + Math.sin(angle) * cell * 0.3,
          Math.max(1.2, cell * 0.025),
          0,
          Math.PI * 2
        );
        context.fill();
      }
    }
    context.restore();
    const label = receiver.id && receiver.emitterIndex !== undefined
      ? `${receiver.id} / E${receiver.emitterIndex + 1}`
      : "RECEIVER";
    this.drawLabel(label, x, y + cell * 0.48, "center");
  }

  drawSecurityGate(game, time) {
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const rightMargin = this.width - (left + boardWidth);
    const width = Math.min(cell * 0.36, rightMargin * 0.42);
    const x = left + boardWidth + Math.min(cell * 0.12, rightMargin * 0.1);
    const y = top + cell * 0.5;
    const height = boardHeight - cell;
    const progress = Math.max(0, Math.min(1, game.gateProgress || 0));
    const active = game.state === "opening" || game.state === "complete";
    const pulse = this.reduceMotion ? 0.5 : (Math.sin(time * 0.005) + 1) * 0.5;
    const openingGlow = game.state === "opening" ? Math.sin(progress * Math.PI) : 0;
    const context = this.context;

    context.save();
    const portalGlow = context.createLinearGradient(x, y, x + width, y);
    portalGlow.addColorStop(0, `rgba(98, 229, 245, ${0.04 + openingGlow * 0.18})`);
    portalGlow.addColorStop(0.5, `rgba(98, 229, 245, ${0.1 + openingGlow * 0.3})`);
    portalGlow.addColorStop(1, `rgba(98, 229, 245, ${0.04 + openingGlow * 0.18})`);
    context.fillStyle = portalGlow;
    context.fillRect(x, y, width, height);

    context.beginPath();
    context.rect(x + 2, y + 2, Math.max(1, width - 4), Math.max(1, height - 4));
    context.clip();
    const panel = context.createLinearGradient(x, y, x + width, y);
    panel.addColorStop(0, "#1a2a3d");
    panel.addColorStop(0.5, "#364a61");
    panel.addColorStop(1, "#16283a");
    context.fillStyle = panel;
    context.fillRect(x + 2, y - progress * height, Math.max(1, width - 4), height - 4);
    context.strokeStyle = "rgba(174, 211, 235, 0.34)";
    context.lineWidth = 1;
    for (let slat = 0; slat < 9; slat += 1) {
      const slatY = y - progress * height + slat * height / 8;
      context.beginPath();
      context.moveTo(x + 3, slatY);
      context.lineTo(x + width - 3, slatY);
      context.stroke();
    }
    context.restore();

    context.strokeStyle = active ? `rgba(98, 229, 245, ${0.68 + pulse * 0.32})` : "rgba(127, 154, 184, 0.72)";
    context.lineWidth = Math.max(2, cell * 0.045);
    context.shadowColor = active ? COLORS.cyan : "rgba(98, 229, 245, 0.2)";
    context.shadowBlur = active ? 10 + openingGlow * 18 : 3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y + height);
    context.moveTo(x + width, y);
    context.lineTo(x + width, y + height);
    context.moveTo(x - cell * 0.06, y);
    context.lineTo(x + width + cell * 0.06, y);
    context.moveTo(x - cell * 0.06, y + height);
    context.lineTo(x + width + cell * 0.06, y + height);
    context.stroke();
    context.shadowBlur = 0;

    for (const indicatorY of [y + cell * 0.18, y + height - cell * 0.18]) {
      context.fillStyle = active && pulse > 0.35 ? COLORS.cyan : "#627b93";
      context.beginPath();
      context.arc(x + width / 2, indicatorY, Math.max(1.5, cell * 0.035), 0, Math.PI * 2);
      context.fill();
    }
    if (game.state === "opening") {
      for (let spark = 0; spark < 7; spark += 1) {
        const phase = this.reduceMotion ? 0.5 : (time * 0.0012 + spark * 0.19) % 1;
        const sparkY = y + height * (1 - ((phase + progress * 0.5) % 1));
        const sparkX = x + width * (0.18 + (spark % 3) * 0.32);
        context.globalAlpha = 0.28 + openingGlow * 0.62;
        context.fillStyle = "#eaffff";
        context.shadowColor = COLORS.cyan;
        context.shadowBlur = 8 + openingGlow * 10;
        context.beginPath();
        context.arc(sparkX, sparkY, Math.max(1.3, cell * 0.025), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
    this.drawLabel("GATE", x + width / 2, y - cell * 0.16, "center");
  }

  drawMirror(mirror, selected, time, opacity = 1, valid = true) {
    const { left, top, cell } = this.layout;
    const x = left + (mirror.x + 0.5) * cell;
    const y = top + (mirror.y + 0.5) * cell;
    const context = this.context;
    const half = cell * 0.3;
    const feedbackProgress = mirror.feedback && !this.reduceMotion
      ? Math.max(0, 1 - (time - mirror.feedbackAt) / 480)
      : 0;
    const feedbackColor = mirror.feedback === "blocked"
      ? "#ff7189"
      : mirror.feedback === "moved"
        ? "#85ffc5"
        : COLORS.cyan;
    const accent = !valid ? "#ff7189" : feedbackProgress > 0 ? feedbackColor : COLORS.cyan;
    context.save();
    context.globalAlpha = opacity;
    context.fillStyle = !valid
      ? "rgba(255, 91, 120, 0.2)"
      : selected
        ? "rgba(98, 229, 245, 0.13)"
        : "rgba(26, 39, 60, 0.92)";
    context.strokeStyle = selected || !valid
      ? accent
      : "rgba(121, 145, 180, 0.45)";
    context.lineWidth = selected ? 1.5 : 1;
    context.beginPath();
    context.roundRect(x - half, y - half, half * 2, half * 2, cell * 0.1);
    context.fill();
    context.stroke();
    if (selected || feedbackProgress > 0 || !valid) {
      context.globalAlpha = opacity * (selected ? 0.72 : Math.max(0.35, feedbackProgress));
      context.strokeStyle = accent;
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(x, y, half * (1.2 + feedbackProgress * 0.45), 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = opacity;
    context.strokeStyle = selected ? accent : "#c0cee1";
    context.lineWidth = Math.max(2, cell * 0.055);
    context.lineCap = "round";
    context.shadowColor = selected || feedbackProgress > 0 ? accent : "rgba(110, 150, 210, 0.3)";
    context.shadowBlur = selected ? 12 + Math.sin(time / 130) * 3 : 4;
    context.translate(x, y);
    context.rotate(mirror.angle ?? (mirror.slash ? -Math.PI / 4 : Math.PI / 4));
    context.beginPath();
    context.moveTo(-half * 0.65, 0);
    context.lineTo(half * 0.65, 0);
    context.stroke();
    const glintPhase = this.reduceMotion
      ? 0.5
      : (time * 0.0018 + mirror.x * 0.37 + mirror.y * 0.61) % 1;
    context.globalAlpha = opacity * (0.42 + feedbackProgress * 0.45);
    context.fillStyle = "#f5ffff";
    context.shadowColor = accent;
    context.shadowBlur = 8 + feedbackProgress * 8;
    context.beginPath();
    context.arc((glintPhase - 0.5) * half * 1.3, 0, Math.max(1.2, cell * 0.032), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawSignalCinematic(game, time) {
    if (game.state !== "detecting" && game.state !== "opening" && game.state !== "complete") return;
    const { left, top, cell, boardWidth, boardHeight } = this.layout;
    const progress = game.state === "detecting"
      ? game.detectionProgress
      : game.state === "opening"
        ? game.gateProgress
        : this.reduceMotion
          ? 0.45
          : Math.max(0, 0.45 - (time - game.completedAt) / 1800);
    if (progress <= 0) return;

    const phase = this.reduceMotion ? 0.5 : (time * 0.00042) % 1;
    const sweepX = left + phase * boardWidth;
    const context = this.context;
    context.save();
    context.globalCompositeOperation = "screen";
    context.fillStyle = `rgba(${game.level.accent}, ${progress * 0.035})`;
    context.fillRect(left, top, boardWidth, boardHeight);
    const sweep = context.createLinearGradient(sweepX - cell * 0.3, top, sweepX + cell * 0.3, top);
    sweep.addColorStop(0, `rgba(${game.level.accent}, 0)`);
    sweep.addColorStop(0.5, `rgba(${game.level.accent}, ${progress * 0.17})`);
    sweep.addColorStop(1, `rgba(${game.level.accent}, 0)`);
    context.fillStyle = sweep;
    context.fillRect(sweepX - cell * 0.3, top, cell * 0.6, boardHeight);
    context.globalAlpha = progress * 0.45;
    context.strokeStyle = `rgba(${game.level.accent}, 0.8)`;
    context.lineWidth = Math.max(1, cell * 0.018);
    context.setLineDash([cell * 0.22, cell * 0.4]);
    context.lineDashOffset = -time * 0.035;
    context.strokeRect(left + 2, top + 2, boardWidth - 4, boardHeight - 4);
    context.restore();
  }

  drawPlayer(player, time) {
    if (!player) return;
    const { left, top, cell } = this.layout;
    const radius = player.radius * cell;
    const x = left + player.x * cell;
    const bob = this.reduceMotion
      ? 0
      : player.isMoving
        ? Math.sin(player.walkPhase * 1.8) * radius * 0.1
        : Math.sin(time * 0.002) * radius * 0.035;
    const y = top + player.y * cell + bob;
    const context = this.context;

    context.save();
    context.fillStyle = "rgba(1, 5, 11, 0.52)";
    context.beginPath();
    context.ellipse(x, y + radius * 0.95, radius * 0.95, radius * 0.42, 0, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(98, 229, 245, 0.3)";
    context.lineWidth = 1;
    context.setLineDash([2, 3]);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);

    const body = context.createRadialGradient(
      x - radius * 0.3,
      y - radius * 0.35,
      radius * 0.05,
      x,
      y,
      radius * 0.8
    );
    body.addColorStop(0, "#e1fdff");
    body.addColorStop(0.3, "#8debf4");
    body.addColorStop(0.72, "#2c7990");
    body.addColorStop(1, "#142d43");
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = 7 + (player.isMoving ? 5 : 0);
    context.fillStyle = body;
    context.strokeStyle = "rgba(203, 250, 255, 0.85)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(x, y, radius * 0.72, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    const visorX = x + player.facing * radius * 0.27;
    context.fillStyle = "#102334";
    context.beginPath();
    context.ellipse(visorX, y, radius * 0.25, radius * 0.38, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#d6fdff";
    context.shadowColor = "#d6fdff";
    context.shadowBlur = 5;
    context.beginPath();
    context.arc(visorX + player.facing * radius * 0.08, y, Math.max(1.2, radius * 0.1), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawOverlay(title, subtitle, game = null, time = 0) {
    const { left, top, boardWidth, boardHeight } = this.layout;
    const context = this.context;
    const centerX = left + boardWidth / 2;
    const centerY = top + boardHeight / 2;
    const timedOut = title === "TIME EXPIRED";
    const elapsed = game ? Math.max(0, time - game.completedAt) : 0;
    const overlayAlpha = game
      ? this.reduceMotion ? 0.76 : Math.min(0.76, elapsed / 280 * 0.76)
      : 0.72;
    context.save();
    context.fillStyle = `rgba(5, 10, 19, ${overlayAlpha})`;
    context.fillRect(left, top, boardWidth, boardHeight);
    context.textAlign = "center";
    context.fillStyle = timedOut ? "#ff9186" : COLORS.cyan;
    context.font = '500 10px "DM Mono", monospace';
    context.fillText(
      timedOut ? "MISSION WINDOW CLOSED" : "CIRCUIT STATUS // VERIFIED",
      centerX,
      centerY - (game ? 49 : 13)
    );
    context.fillStyle = COLORS.text;
    context.font = `600 ${Math.max(17, this.layout.cell * (game ? 0.3 : 0.34))}px "Space Grotesk", sans-serif`;
    context.fillText(title, centerX, centerY + (game ? -19 : 17));
    context.fillStyle = "#9aa9be";
    context.font = '400 11px "Space Grotesk", sans-serif';
    context.fillText(subtitle, centerX, centerY + (game ? 7 : 42));
    if (game) {
      this.drawVictorySummary(game, centerX, centerY + 42, elapsed);
    }
    context.restore();
  }

  drawVictorySummary(game, centerX, centerY, elapsed) {
    const context = this.context;
    for (let index = 0; index < 3; index += 1) {
      const progress = this.reduceMotion
        ? 1
        : Math.min(1, Math.max(0, (elapsed - index * 110) / 300));
      const scale = 0.55 + (1 - Math.cos(progress * Math.PI)) * 0.225;
      context.save();
      context.translate(centerX + (index - 1) * 34, centerY);
      context.scale(scale, scale);
      context.globalAlpha = progress === 0 ? 0.35 : 0.5 + progress * 0.5;
      context.beginPath();
      for (let point = 0; point < 10; point += 1) {
        const angle = -Math.PI / 2 + point * Math.PI / 5;
        const radius = point % 2 === 0 ? 12 : 5.3;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      const earned = index < game.stars;
      context.fillStyle = earned ? "#ffe39b" : "rgba(166, 183, 207, 0.12)";
      context.strokeStyle = earned ? "#fff2c9" : "rgba(166, 183, 207, 0.55)";
      context.lineWidth = 1.3;
      context.shadowColor = earned ? "#ffc85f" : "transparent";
      context.shadowBlur = earned ? 10 : 0;
      if (earned) context.fill();
      context.stroke();
      context.restore();
    }

    const countProgress = this.reduceMotion ? 1 : Math.min(1, elapsed / 460);
    const score = Math.round(game.levelScore * countProgress);
    context.textAlign = "center";
    context.fillStyle = "#e7f2ff";
    context.font = '500 10px "DM Mono", monospace';
    context.fillText(`${game.stars}/3 STARS  ·  SCORE ${score}`, centerX, centerY + 27);
    context.fillStyle = "#91a0b7";
    context.font = '400 9px "DM Mono", monospace';
    context.fillText(`TOTAL ${game.totalScore}  ·  TURNS ${String(game.moves).padStart(2, "0")} / PAR ${String(game.level.parMoves).padStart(2, "0")}`, centerX, centerY + 43);
  }

  drawTransitionOverlay(game) {
    const { left, top, boardWidth, boardHeight } = this.layout;
    const context = this.context;
    const leaving = game.state === "transition-out";
    const opacity = (leaving ? game.transitionProgress : 1 - game.transitionProgress) * 0.92;
    context.save();
    context.fillStyle = `rgba(4, 9, 17, ${opacity})`;
    context.fillRect(left, top, boardWidth, boardHeight);
    context.globalAlpha = Math.min(1, opacity * 1.4);
    context.textAlign = "center";
    context.fillStyle = COLORS.cyan;
    context.font = '500 10px "DM Mono", monospace';
    context.fillText(`SECTOR ${String(game.levelIndex + (leaving ? 2 : 1)).padStart(2, "0")}`, left + boardWidth / 2, top + boardHeight / 2 - 9);
    context.fillStyle = COLORS.text;
    context.font = `600 ${Math.max(17, this.layout.cell * 0.3)}px "Space Grotesk", sans-serif`;
    context.fillText(game.transitionName, left + boardWidth / 2, top + boardHeight / 2 + 20);
    context.restore();
  }

  drawLabel(text, x, y, align) {
    const context = this.context;
    context.save();
    context.fillStyle = COLORS.muted;
    context.font = '500 8px "DM Mono", monospace';
    context.textAlign = align;
    context.fillText(text, x, y);
    context.restore();
  }

  mirrorAt(clientX, clientY, mirrors) {
    if (!this.layout) return -1;
    const bounds = this.canvas.getBoundingClientRect();
    const boardX = clientX - bounds.left;
    const boardY = clientY - bounds.top;
    const { left, top, cell } = this.layout;
    return mirrors.findIndex((mirror) => {
      const centerX = left + (mirror.x + 0.5) * cell;
      const centerY = top + (mirror.y + 0.5) * cell;
      return Math.hypot(boardX - centerX, boardY - centerY) < cell * 0.42;
    });
  }

  cellAt(clientX, clientY) {
    if (!this.layout) return null;
    const bounds = this.canvas.getBoundingClientRect();
    const boardX = clientX - bounds.left - this.layout.left;
    const boardY = clientY - bounds.top - this.layout.top;
    const x = Math.floor(boardX / this.layout.cell);
    const y = Math.floor(boardY / this.layout.cell);
    if (x < 0 || x >= GRID.columns || y < 0 || y >= GRID.rows) return null;
    return { x, y };
  }

  destroy() {
    this.resizeObserver.disconnect();
  }
}
