import { LEVELS, traceBeam } from "./levels.js";

export class Game {
  constructor(renderer, elements) {
    this.renderer = renderer;
    this.elements = elements;
    this.state = "title";
    this.levelIndex = 0;
    this.moves = 0;
    this.selectedMirror = -1;
    this.animationFrame = 0;
    this.startScreenTimeout = 0;
    this.level = this.copyLevel(LEVELS[this.levelIndex]);
    this.beam = traceBeam(this.level);
    this.bindEvents();
    this.updateControls();
    this.updateReadout();
    this.loop = this.loop.bind(this);
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  get isFinalLevel() {
    return this.levelIndex === LEVELS.length - 1;
  }

  bindEvents() {
    this.elements.start.addEventListener("click", () => this.start());
    this.elements.restart.addEventListener("click", () => this.reset());
    this.elements.pause.addEventListener("click", () => this.togglePause());
    this.elements.continue.addEventListener("click", () => this.nextLevel());
    this.elements.canvas.addEventListener("pointerdown", (event) => this.handlePointer(event));
    this.elements.startScreen.addEventListener("transitionend", (event) => {
      if (event.target === this.elements.startScreen && event.propertyName === "opacity" && this.state !== "title") {
        this.hideStartScreen();
      }
    });
    window.addEventListener("keydown", (event) => this.handleKey(event));
    window.addEventListener("beforeunload", () => this.destroy(), { once: true });
  }

  start() {
    if (this.state !== "title") return;
    this.state = "playing";
    this.announce(`Sector ${this.levelIndex + 1}: ${this.level.name}. Rotate a mirror to route the beam.`);
    this.updateControls();
  }

  reset() {
    if (this.state === "title") {
      this.start();
      return;
    }
    this.levelIndex = 0;
    this.loadLevel("playing");
    this.announce("Puzzle reset. Route the beam to the receiver.");
  }

  nextLevel() {
    if (this.state !== "complete" || this.isFinalLevel) return;
    this.levelIndex += 1;
    this.loadLevel("playing");
    this.announce(`Sector ${this.levelIndex + 1}: ${this.level.name}.`);
  }

  loadLevel(state) {
    this.level = this.copyLevel(LEVELS[this.levelIndex]);
    this.moves = 0;
    this.selectedMirror = -1;
    this.state = state;
    this.beam = traceBeam(this.level);
    this.updateReadout();
    this.updateControls();
  }

  copyLevel(level) {
    return {
      ...level,
      mirrors: level.mirrors.map((mirror) => ({ ...mirror }))
    };
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.announce("Game paused.");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.announce("Game resumed.");
    } else {
      return;
    }
    this.updateControls();
  }

  handlePointer(event) {
    if (this.state !== "playing") return;
    const index = this.renderer.mirrorAt(event.clientX, event.clientY, this.level.mirrors);
    if (index >= 0) this.rotateMirror(index);
  }

  handleKey(event) {
    if (event.key === "Escape") {
      this.togglePause();
      return;
    }
    if (this.state !== "playing" || event.key.toLowerCase() !== "r") return;
    const index = this.selectedMirror >= 0 ? this.selectedMirror : 0;
    this.rotateMirror(index);
  }

  rotateMirror(index) {
    if (this.state !== "playing" || !this.level.mirrors[index]) return;
    this.selectedMirror = index;
    this.level.mirrors[index].slash = !this.level.mirrors[index].slash;
    this.moves += 1;
    this.beam = traceBeam(this.level);
    this.updateReadout();
    if (this.beam.hit) {
      this.state = "complete";
      this.announce(this.isFinalLevel
        ? "Signal unlocked. All sectors are online."
        : `Sector ${this.levelIndex + 1} complete. Continue to the next sector.`);
      this.updateControls();
    }
  }

  updateReadout() {
    this.elements.levelReadout.textContent = `${String(this.levelIndex + 1).padStart(2, "0")} / ${String(LEVELS.length).padStart(2, "0")}`;
    this.elements.movesReadout.textContent = String(this.moves).padStart(2, "0");
  }

  updateControls() {
    this.elements.app.dataset.state = this.state;
    const isTitle = this.state === "title";
    this.elements.topbar.toggleAttribute("inert", isTitle);
    this.elements.gameShell.toggleAttribute("inert", isTitle);
    this.elements.topbar.setAttribute("aria-hidden", String(isTitle));
    this.elements.gameShell.setAttribute("aria-hidden", String(isTitle));
    this.updateStartScreen(isTitle);
    this.elements.pause.hidden = this.state !== "playing" && this.state !== "paused";
    this.elements.pause.textContent = this.state === "paused" ? "Resume" : "Pause";
    this.elements.continue.hidden = this.state !== "complete" || this.isFinalLevel;
    this.elements.restart.disabled = this.state === "title";
  }

  updateStartScreen(isTitle) {
    const screen = this.elements.startScreen;
    if (isTitle) {
      window.clearTimeout(this.startScreenTimeout);
      screen.hidden = false;
      screen.classList.remove("is-leaving");
      screen.setAttribute("aria-hidden", "false");
      this.elements.start.disabled = false;
      return;
    }

    if (screen.hidden || screen.classList.contains("is-leaving")) return;
    screen.classList.add("is-leaving");
    screen.setAttribute("aria-hidden", "true");
    this.elements.start.disabled = true;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 20 : 700;
    this.startScreenTimeout = window.setTimeout(() => this.hideStartScreen(), delay);
  }

  hideStartScreen() {
    if (this.state === "title") return;
    window.clearTimeout(this.startScreenTimeout);
    this.elements.startScreen.hidden = true;
    this.elements.pause.focus({ preventScroll: true });
  }

  announce(message) {
    this.elements.status.textContent = message;
  }

  loop(time) {
    this.renderer.render(this, time);
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    window.clearTimeout(this.startScreenTimeout);
    this.renderer.destroy();
  }
}
