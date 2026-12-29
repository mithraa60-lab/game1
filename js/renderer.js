import { GRID } from "./levels.js";

const COLORS = {
  text: "#dce8f8",
  muted: "#6d7b94",
  grid: "rgba(120, 150, 190, 0.095)",
  cyan: "#62e5f5",
  blue: "#5887ff",
};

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
    const cell = Math.min((this.width - 44) / GRID.columns, (this.height - 44) / GRID.rows);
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
    this.drawGrid();

    if (game.state === "title") {
      this.drawTitle();
      return;
    }

    this.drawBeam(game.beam, game.state === "complete", time);
    this.drawEmitter(game.level.emitter);
    this.drawReceiver(game.level.receiver, game.state === "complete", time);
    game.level.mirrors.forEach((mirror, index) => this.drawMirror(mirror, index === game.selectedMirror, time));

    if (game.state === "paused") this.drawOverlay("SYSTEM PAUSED", "Resume when you're ready");
    if (game.state === "complete") {
      this.drawOverlay(
        game.isFinalLevel ? "SIGNAL UNLOCKED" : "ALIGNMENT COMPLETE",
        game.isFinalLevel ? "All sectors are online" : "Receiver connection established"
      );
    }
  }

  drawParticles(time) {
    const context = this.particleContext;
    context.clearRect(0, 0, this.particleWidth, this.particleHeight);
    const particles = this.particles.map((particle) => {
      const drift = this.reduceMotion ? 0 : time * particle.drift / 1000;
      const sway = this.reduceMotion ? 0 : Math.sin(time * 0.00018 + particle.phase) * 0.006;
      return {
        x: ((particle.x + sway + 1) % 1) * this.particleWidth,
        y: ((particle.y + drift) % 1) * this.particleHeight,
        radius: particle.radius,
        alpha: this.reduceMotion ? 0.24 : 0.18 + (Math.sin(time * 0.001 + particle.phase) + 1) * 0.11
      };
    });

    context.save();
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      for (let nextIndex = index + 1; nextIndex < particles.length; nextIndex += 1) {
        const next = particles[nextIndex];
        const distance = Math.hypot(particle.x - next.x, particle.y - next.y);
        if (distance > 92) continue;
        context.strokeStyle = `rgba(98, 181, 218, ${(1 - distance / 92) * 0.1})`;
        context.lineWidth = 0.6;
        context.beginPath();
        context.moveTo(particle.x, particle.y);
        context.lineTo(next.x, next.y);
        context.stroke();
      }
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
    context.fillText("THREE CIRCUITS // ONE SIGNAL", centerX, centerY + cell * 2.55);
    context.restore();
  }

  drawBeam(beam, complete, time) {
    if (!beam || beam.cells.length === 0) return;
    const { left, top, cell } = this.layout;
    const context = this.context;
    context.save();
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = complete ? "rgba(98, 229, 245, 0.22)" : "rgba(88, 135, 255, 0.16)";
    context.lineWidth = Math.max(5, cell * 0.23);
    context.beginPath();
    context.moveTo(left + (beam.cells[0].x + 0.5) * cell, top + (beam.cells[0].y + 0.5) * cell);
    for (let index = 1; index < beam.cells.length; index += 1) {
      context.lineTo(left + (beam.cells[index].x + 0.5) * cell, top + (beam.cells[index].y + 0.5) * cell);
    }
    context.stroke();

    context.strokeStyle = complete ? COLORS.cyan : COLORS.blue;
    context.lineWidth = Math.max(1.5, cell * 0.045);
    context.shadowColor = complete ? COLORS.cyan : COLORS.blue;
    context.shadowBlur = complete ? 17 : 10;
    context.setLineDash([cell * 0.18, cell * 0.16]);
    context.lineDashOffset = -((time / 70) % (cell * 0.34));
    context.beginPath();
    context.moveTo(left + (beam.cells[0].x + 0.5) * cell, top + (beam.cells[0].y + 0.5) * cell);
    beam.cells.slice(1).forEach((point) => {
      context.lineTo(left + (point.x + 0.5) * cell, top + (point.y + 0.5) * cell);
    });
    context.stroke();
    context.restore();
  }

  drawEmitter(emitter) {
    const { left, top, cell } = this.layout;
    const x = left + (emitter.x + 0.5) * cell;
    const y = top + (emitter.y + 0.5) * cell;
    const context = this.context;
    context.save();
    context.fillStyle = "#132239";
    context.strokeStyle = "#41607e";
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x - cell * 0.27, y - cell * 0.27, cell * 0.54, cell * 0.54, cell * 0.1);
    context.fill();
    context.stroke();
    context.fillStyle = COLORS.cyan;
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = 13;
    context.beginPath();
    context.arc(x, y, cell * 0.09, 0, Math.PI * 2);
    context.fill();
    context.restore();
    this.drawLabel("SOURCE", x, y + cell * 0.48, "center");
  }

  drawReceiver(receiver, active, time) {
    const { left, top, cell } = this.layout;
    const x = left + (receiver.x + 0.5) * cell;
    const y = top + (receiver.y + 0.5) * cell;
    const context = this.context;
    context.save();
    context.strokeStyle = active ? COLORS.cyan : "rgba(98, 229, 245, 0.48)";
    context.lineWidth = 2;
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = active ? 18 + Math.sin(time / 160) * 5 : 6;
    context.beginPath();
    context.arc(x, y, cell * 0.22, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(x, y, cell * 0.105, 0, Math.PI * 2);
    context.fillStyle = active ? COLORS.cyan : "rgba(98, 229, 245, 0.2)";
    context.fill();
    context.restore();
    this.drawLabel("RECEIVER", x, y + cell * 0.48, "center");
  }

  drawMirror(mirror, selected, time) {
    const { left, top, cell } = this.layout;
    const x = left + (mirror.x + 0.5) * cell;
    const y = top + (mirror.y + 0.5) * cell;
    const context = this.context;
    const half = cell * 0.3;
    context.save();
    context.fillStyle = selected ? "rgba(98, 229, 245, 0.13)" : "rgba(26, 39, 60, 0.92)";
    context.strokeStyle = selected ? "rgba(98, 229, 245, 0.85)" : "rgba(121, 145, 180, 0.45)";
    context.lineWidth = selected ? 1.5 : 1;
    context.beginPath();
    context.roundRect(x - half, y - half, half * 2, half * 2, cell * 0.1);
    context.fill();
    context.stroke();
    context.strokeStyle = selected ? COLORS.cyan : "#c0cee1";
    context.lineWidth = Math.max(2, cell * 0.055);
    context.lineCap = "round";
    context.shadowColor = selected ? COLORS.cyan : "rgba(110, 150, 210, 0.3)";
    context.shadowBlur = selected ? 12 + Math.sin(time / 130) * 3 : 4;
    context.beginPath();
    if (mirror.slash) {
      context.moveTo(x - half * 0.65, y + half * 0.65);
      context.lineTo(x + half * 0.65, y - half * 0.65);
    } else {
      context.moveTo(x - half * 0.65, y - half * 0.65);
      context.lineTo(x + half * 0.65, y + half * 0.65);
    }
    context.stroke();
    context.restore();
  }

  drawOverlay(title, subtitle) {
    const { left, top, boardWidth, boardHeight } = this.layout;
    const context = this.context;
    const centerX = left + boardWidth / 2;
    const centerY = top + boardHeight / 2;
    context.save();
    context.fillStyle = "rgba(5, 10, 19, 0.72)";
    context.fillRect(left, top, boardWidth, boardHeight);
    context.textAlign = "center";
    context.fillStyle = COLORS.cyan;
    context.font = '500 10px "DM Mono", monospace';
    context.fillText("CIRCUIT STATUS // VERIFIED", centerX, centerY - 13);
    context.fillStyle = COLORS.text;
    context.font = `600 ${Math.max(17, this.layout.cell * 0.34)}px "Space Grotesk", sans-serif`;
    context.fillText(title, centerX, centerY + 17);
    context.fillStyle = "#9aa9be";
    context.font = '400 11px "Space Grotesk", sans-serif';
    context.fillText(subtitle, centerX, centerY + 42);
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

  destroy() {
    this.resizeObserver.disconnect();
  }
}
