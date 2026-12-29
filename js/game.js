import { LEVELS, traceBeams } from "./levels.js";
import { Player } from "./player.js";

export class Game {
  constructor(renderer, elements) {
    this.renderer = renderer;
    this.elements = elements;
    this.state = "title";
    this.levelIndex = 0;
    this.moves = 0;
    this.selectedMirror = -1;
    this.player = new Player({ x: 1, y: 5 });
    this.tutorialStep = 0;
    this.animationFrame = 0;
    this.startScreenTimeout = 0;
    this.lastFrameTime = null;
    this.collisionAnnounced = false;
    this.level = this.copyLevel(LEVELS[this.levelIndex]);
    this.beams = traceBeams(this.level);
    this.beam = this.beams[0];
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
    this.elements.tutorialOpen.addEventListener("click", () => this.showTutorial());
    this.elements.tutorialClose.addEventListener("click", () => this.closeTutorial());
    this.elements.tutorialPrevious.addEventListener("click", () => this.changeTutorialStep(-1));
    this.elements.tutorialNext.addEventListener("click", () => this.changeTutorialStep(1));
    this.elements.restart.addEventListener("click", () => this.reset());
    this.elements.pause.addEventListener("click", () => this.togglePause());
    this.elements.continue.addEventListener("click", () => this.nextLevel());
    this.elements.canvas.addEventListener("pointerdown", (event) => this.handlePointer(event));
    window.addEventListener("keyup", (event) => this.handleKeyUp(event));
    window.addEventListener("blur", () => this.player.clearInput());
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
    this.closeTutorial(false);
    this.state = "playing";
    this.announce(`Sector ${this.levelIndex + 1}: ${this.level.name}. Rotate a mirror to route the beam.`);
    this.updateControls();
  }

  showTutorial() {
    if (this.state !== "title") return;
    this.tutorialStep = 0;
    this.elements.startScreen.inert = true;
    this.elements.startScreen.setAttribute("aria-hidden", "true");
    this.elements.tutorialScreen.hidden = false;
    this.elements.tutorialScreen.setAttribute("aria-hidden", "false");
    this.updateTutorial();
    this.elements.tutorialClose.focus({ preventScroll: true });
  }

  closeTutorial(restoreFocus = true) {
    if (this.elements.tutorialScreen.hidden) return;
    this.elements.tutorialScreen.hidden = true;
    this.elements.tutorialScreen.setAttribute("aria-hidden", "true");
    this.elements.startScreen.inert = false;
    this.elements.startScreen.setAttribute("aria-hidden", "false");
    if (restoreFocus) this.elements.tutorialOpen.focus({ preventScroll: true });
  }

  changeTutorialStep(direction) {
    const finalStep = this.elements.tutorialSlides.length - 1;
    if (direction > 0 && this.tutorialStep === finalStep) {
      this.closeTutorial(false);
      this.start();
      return;
    }

    this.tutorialStep = Math.max(0, Math.min(finalStep, this.tutorialStep + direction));
    this.updateTutorial();
  }

  updateTutorial() {
    const total = this.elements.tutorialSlides.length;
    this.elements.tutorialSlides.forEach((slide, index) => {
      const active = index === this.tutorialStep;
      slide.hidden = !active;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });

    const stepNumber = String(this.tutorialStep + 1).padStart(2, "0");
    this.elements.tutorialStepNumber.textContent = stepNumber;
    this.elements.tutorialCurrentPage.textContent = stepNumber;
    this.elements.tutorialProgress.style.width = `${((this.tutorialStep + 1) / total) * 100}%`;
    this.elements.tutorialPrevious.disabled = this.tutorialStep === 0;
    this.elements.tutorialNext.querySelector("span").textContent =
      this.tutorialStep === total - 1 ? "Start puzzle" : "Next step";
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
    this.player = new Player({ x: 1, y: 5 });
    this.collisionAnnounced = false;
    this.state = state;
    this.beams = traceBeams(this.level);
    this.beam = this.beams[0];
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
    this.player.clearInput();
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
    if (index >= 0) {
      this.player.stop();
      this.rotateMirror(index);
      return;
    }

    const cell = this.renderer.cellAt(event.clientX, event.clientY);
    if (!cell) return;
    if (!this.player.moveToCell(cell.x, cell.y, this.blockedCells())) {
      this.player.stop();
      this.announce("That cell is blocked. Choose an open floor tile.");
      return;
    }
    this.collisionAnnounced = false;
    this.announce(`Drone moving to tile ${cell.x + 1}, ${cell.y + 1}.`);
  }

  handleKey(event) {
    if (!this.elements.tutorialScreen.hidden) {
      this.handleTutorialKey(event);
      return;
    }
    if (event.key === "Escape") {
      this.togglePause();
      return;
    }
    if (this.state !== "playing") return;
    const key = event.key.toLowerCase();
    if (this.player.setKey(key, true)) {
      event.preventDefault();
      return;
    }
    if (key === "q" || key === "e") {
      event.preventDefault();
      this.selectMirror(key === "e" ? 1 : -1);
      return;
    }
    if (key === "r" || event.code === "Space") {
      event.preventDefault();
      const index = this.selectedMirror >= 0 ? this.selectedMirror : 0;
      this.rotateMirror(index);
    }
  }

  handleKeyUp(event) {
    this.player.setKey(event.key.toLowerCase(), false);
  }

  handleTutorialKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      this.closeTutorial();
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      this.changeTutorialStep(event.key === "ArrowRight" ? 1 : -1);
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = Array.from(this.elements.tutorialScreen.querySelectorAll("button:not(:disabled)"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  selectMirror(direction) {
    const mirrorCount = this.level.mirrors.length;
    if (mirrorCount === 0) return;
    if (this.selectedMirror < 0) {
      this.selectedMirror = direction > 0 ? 0 : mirrorCount - 1;
    } else {
      this.selectedMirror = (this.selectedMirror + direction + mirrorCount) % mirrorCount;
    }
    this.announce(`Mirror ${this.selectedMirror + 1} of ${mirrorCount} selected. Press R or Space to rotate.`);
  }

  blockedCells() {
    return [
      ...this.level.mirrors,
      ...this.level.emitters,
      this.level.receiver
    ];
  }

  rotateMirror(index) {
    if (this.state !== "playing" || !this.level.mirrors[index]) return;
    this.selectedMirror = index;
    this.level.mirrors[index].slash = !this.level.mirrors[index].slash;
    this.moves += 1;
    this.beams = traceBeams(this.level);
    this.beam = this.beams[0];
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
    this.elements.canvas.focus({ preventScroll: true });
  }

  announce(message) {
    this.elements.status.textContent = message;
  }

  loop(time) {
    const delta = this.lastFrameTime === null ? 0 : (time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    if (this.state === "playing") {
      const collision = this.player.update(delta, this.blockedCells());
      if (collision && !this.collisionAnnounced) {
        this.announce("The drone reached a solid obstacle.");
      }
      this.collisionAnnounced = collision;
    }
    this.renderer.render(this, time);
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    window.clearTimeout(this.startScreenTimeout);
    this.renderer.destroy();
  }
}
