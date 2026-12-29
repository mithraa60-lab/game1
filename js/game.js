import { AudioEngine } from "./audio.js";
import { GRID, LEVELS, traceBeams } from "./levels.js";
import { Player } from "./player.js";

export class Game {
  constructor(renderer, elements) {
    this.renderer = renderer;
    this.elements = elements;
    this.audio = new AudioEngine();
    this.audioErrorAnnounced = false;
    this.state = "title";
    this.levelIndex = 0;
    this.moves = 0;
    this.countdownTotalMs = 0;
    this.countdownRemainingMs = 0;
    this.countdownLastSecond = null;
    this.countdownWarningAnnounced = false;
    this.levelScore = 0;
    this.totalScore = 0;
    this.stars = 0;
    this.totalStars = 0;
    this.completedAt = null;
    this.selectedMirror = -1;
    this.drag = null;
    this.hintIndex = -1;
    this.detectionProgress = 0;
    this.detectionStartedAt = null;
    this.gateProgress = 0;
    this.gateStartedAt = null;
    this.transitionName = "";
    this.transitionProgress = 0;
    this.transitionStartedAt = null;
    this.player = new Player({ x: 1, y: 5 });
    this.tutorialStep = 0;
    this.animationFrame = 0;
    this.startScreenTimeout = 0;
    this.notificationTimeout = 0;
    this.lastFrameTime = null;
    this.collisionAnnounced = false;
    this.level = this.copyLevel(LEVELS[this.levelIndex]);
    this.movingObstacles = this.createMovingObstacles(this.level);
    this.beams = traceBeams(this.level, this.movingObstacles);
    this.beam = this.beams[0];
    this.bindEvents();
    this.updateAudioControls();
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
    this.elements.resultPrimary.addEventListener("click", () => this.handleResultPrimary());
    this.elements.resultReplay.addEventListener("click", () => this.handleResultReplay());
    this.elements.hintButton.addEventListener("click", () => this.showHint());
    this.elements.audioEffects.addEventListener("click", () => this.toggleAudioEffects());
    this.elements.audioMusic.addEventListener("click", () => this.toggleAudioMusic());
    this.elements.canvas.addEventListener("pointerdown", (event) => this.handlePointerDown(event));
    this.elements.canvas.addEventListener("pointermove", (event) => this.handlePointerMove(event));
    this.elements.canvas.addEventListener("pointerup", (event) => this.handlePointerUp(event));
    this.elements.canvas.addEventListener("pointercancel", (event) => this.handlePointerCancel(event));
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
    this.playSound("start");
    this.closeTutorial(false);
    this.state = "playing";
    this.announce(`Sector ${this.levelIndex + 1}: ${this.level.name}. Rotate or move a mirror to route the beam.`);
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
    if (this.state === "failed") {
      this.retryCurrentLevel();
      return;
    }
    this.restartCampaign();
  }

  restartCampaign() {
    this.audio.setPaused(false).catch(() => this.reportAudioError());
    this.levelIndex = 0;
    this.totalScore = 0;
    this.totalStars = 0;
    this.transitionName = "";
    this.loadLevel("playing");
    this.announce("Campaign restarted. Route the beam to the receiver.");
  }

  retryCurrentLevel() {
    if (this.state !== "failed" && this.state !== "complete") return;
    this.audio.setPaused(false).catch(() => this.reportAudioError());
    if (this.state === "complete") {
      this.totalScore = Math.max(0, this.totalScore - this.levelScore);
      this.totalStars = Math.max(0, this.totalStars - this.stars);
    }
    this.loadLevel("playing");
    this.announce(`Retrying ${this.level.name}. Route the beam to its receiver.`);
  }

  handleResultPrimary() {
    if (this.state === "failed") {
      this.retryCurrentLevel();
    } else if (this.state === "complete" && this.isFinalLevel) {
      this.restartCampaign();
    } else {
      this.nextLevel();
    }
  }

  handleResultReplay() {
    if (this.state === "failed") {
      this.restartCampaign();
    } else {
      this.retryCurrentLevel();
    }
  }

  nextLevel() {
    if (this.state !== "complete" || this.isFinalLevel) return;
    this.transitionName = LEVELS[this.levelIndex + 1].name;
    this.transitionProgress = 0;
    this.transitionStartedAt = performance.now();
    this.state = "transition-out";
    this.updateControls();
  }

  loadLevel(state) {
    this.level = this.copyLevel(LEVELS[this.levelIndex]);
    this.movingObstacles = this.createMovingObstacles(this.level);
    this.countdownTotalMs = (this.level.timeLimitSeconds || 0) * 1000;
    this.countdownRemainingMs = this.countdownTotalMs;
    this.countdownLastSecond = null;
    this.countdownWarningAnnounced = false;
    this.moves = 0;
    this.levelScore = 0;
    this.stars = 0;
    this.completedAt = null;
    this.selectedMirror = -1;
    this.drag = null;
    this.hintIndex = -1;
    this.elements.hintMessage.textContent = "";
    this.elements.hintMessage.hidden = true;
    this.detectionProgress = 0;
    this.detectionStartedAt = null;
    this.gateProgress = 0;
    this.gateStartedAt = null;
    this.transitionProgress = 0;
    this.transitionStartedAt = null;
    this.player = new Player({ x: 1, y: 5 });
    this.collisionAnnounced = false;
    this.state = state;
    this.beams = traceBeams(this.level, this.movingObstacles);
    this.beam = this.beams[0];
    this.updateReadout();
    this.updateControls();
  }

  copyLevel(level) {
    return {
      ...level,
      mirrors: level.mirrors.map((mirror) => {
        const angle = mirror.slash ? -Math.PI / 4 : Math.PI / 4;
        return {
          ...mirror,
          angle,
          rotationFrom: angle,
          rotationTarget: angle,
          rotationStartedAt: null,
          feedback: "",
          feedbackAt: 0
        };
      })
    };
  }

  createMovingObstacles(level) {
    return (level.movingObstacles || []).map((definition) => ({
      ...definition,
      x: definition.centerX - definition.width / 2,
      y: definition.centerY - definition.height / 2
    }));
  }

  getReceivers() {
    return this.level.receivers || [this.level.receiver];
  }

  isReceiverActive(receiver) {
    if (!this.level.receivers) {
      return this.beam.hit && this.beam.hitObject === receiver;
    }
    const assignedEmitter = this.level.emitters[receiver.emitterIndex];
    return this.beams.some((beam) =>
      beam.emitter === assignedEmitter &&
      beam.hitType === "receiver" &&
      beam.hitObject === receiver
    );
  }

  areReceiversSynchronized() {
    if (!this.level.receivers) return this.beam.hit;
    return this.level.receivers.length > 0 &&
      this.level.receivers.every((receiver) => this.isReceiverActive(receiver));
  }

  togglePause() {
    this.player.clearInput();
    this.drag = null;
    if (this.state === "playing") {
      this.state = "paused";
      this.audio.setPaused(true);
      this.announce("Game paused.");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.audio.setPaused(false).catch(() => this.reportAudioError());
      if (this.refreshBeams()) return;
      this.announce("Game resumed.");
    } else {
      return;
    }
    this.updateControls();
  }

  handlePointerDown(event) {
    if (this.state !== "playing" || event.button !== 0 || this.drag) return;
    const index = this.renderer.mirrorAt(event.clientX, event.clientY, this.level.mirrors);
    if (index >= 0) {
      this.player.stop();
      this.selectedMirror = index;
      this.drag = {
        index,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        preview: null
      };
      this.elements.canvas.setPointerCapture(event.pointerId);
      this.announce(`Mirror ${index + 1} selected. Tap to rotate or drag to move.`);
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

  handlePointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    if (!this.drag.moved && Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY) < 6) return;
    this.drag.moved = true;
    const cell = this.renderer.cellAt(event.clientX, event.clientY);
    this.drag.preview = cell
      ? { ...cell, valid: this.isMirrorPlacementValid(this.drag.index, cell.x, cell.y) }
      : null;
    event.preventDefault();
  }

  handlePointerUp(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const drag = this.drag;
    this.drag = null;
    if (this.elements.canvas.hasPointerCapture(event.pointerId)) {
      this.elements.canvas.releasePointerCapture(event.pointerId);
    }

    if (this.state !== "playing") return;
    if (!drag.moved) {
      this.rotateMirror(drag.index);
      return;
    }
    if (!drag.preview || !drag.preview.valid) {
      this.setMirrorFeedback(drag.index, "blocked");
      this.announce("Mirror placement blocked. Drop it on an open tile.");
      return;
    }
    this.placeMirror(drag.index, drag.preview.x, drag.preview.y);
  }

  handlePointerCancel(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.drag = null;
    this.announce("Mirror move cancelled.");
  }

  handleKey(event) {
    if (this.state === "failed" || this.state === "complete") {
      this.handleResultKey(event);
      return;
    }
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
    if (key === "h") {
      event.preventDefault();
      if (!event.repeat) this.showHint();
      return;
    }
    if (event.shiftKey && key.startsWith("arrow")) {
      event.preventDefault();
      const direction = {
        arrowleft: { x: -1, y: 0 },
        arrowright: { x: 1, y: 0 },
        arrowup: { x: 0, y: -1 },
        arrowdown: { x: 0, y: 1 }
      }[key];
      if (direction) this.moveMirrorBy(this.selectedMirror >= 0 ? this.selectedMirror : 0, direction.x, direction.y);
      return;
    }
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

  handleResultKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = [this.elements.resultPrimary, this.elements.resultReplay];
    if (event.shiftKey && document.activeElement === focusable[0]) {
      event.preventDefault();
      focusable[1].focus();
    } else if (!event.shiftKey && document.activeElement === focusable[1]) {
      event.preventDefault();
      focusable[0].focus();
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
    this.announce(`Mirror ${this.selectedMirror + 1} of ${mirrorCount} selected. Press R or Space to rotate, or Shift plus an arrow to move.`);
  }

  moveMirrorBy(index, xOffset, yOffset) {
    const mirror = this.level.mirrors[index];
    if (!mirror) return;
    this.selectedMirror = index;
    this.placeMirror(index, mirror.x + xOffset, mirror.y + yOffset);
  }

  isMirrorPlacementValid(index, x, y) {
    if (x < 0 || x >= GRID.columns || y < 0 || y >= GRID.rows) return false;
    if (this.level.emitters.some((emitter) => emitter.x === x && emitter.y === y)) return false;
    if (this.getReceivers().some((receiver) => receiver.x === x && receiver.y === y)) return false;
    if (this.level.mirrors.some((mirror, mirrorIndex) => mirrorIndex !== index && mirror.x === x && mirror.y === y)) {
      return false;
    }
    if (this.movingObstacles.some((obstacle) => this.rectanglesOverlap({ x, y, width: 1, height: 1 }, obstacle))) return false;
    return this.player.canOccupy(this.player.x, this.player.y, [{ x, y }]);
  }

  rectanglesOverlap(first, second) {
    const firstWidth = first.width ?? 1;
    const firstHeight = first.height ?? 1;
    const secondWidth = second.width ?? 1;
    const secondHeight = second.height ?? 1;
    return first.x < second.x + secondWidth &&
      first.x + firstWidth > second.x &&
      first.y < second.y + secondHeight &&
      first.y + firstHeight > second.y;
  }

  updateMovingObstacles(delta) {
    if (delta <= 0) return;
    const staticObjects = [...this.level.emitters, ...this.getReceivers(), ...this.level.mirrors];
    this.movingObstacles.forEach((obstacle, index) => {
      const axis = obstacle.axis === "x" ? "centerX" : "centerY";
      let nextPosition = obstacle[axis] + obstacle.speed * delta * obstacle.direction;
      let nextDirection = obstacle.direction;
      if (nextPosition < obstacle.min) {
        nextPosition = obstacle.min;
        nextDirection = 1;
      } else if (nextPosition > obstacle.max) {
        nextPosition = obstacle.max;
        nextDirection = -1;
      }

      const candidate = {
        ...obstacle,
        [axis]: nextPosition,
        x: (axis === "centerX" ? nextPosition : obstacle.centerX) - obstacle.width / 2,
        y: (axis === "centerY" ? nextPosition : obstacle.centerY) - obstacle.height / 2
      };
      const overlapsStaticObject = staticObjects.some((object) => this.rectanglesOverlap(candidate, object));
      const overlapsMovingObstacle = this.movingObstacles.some((other, otherIndex) =>
        otherIndex !== index && this.rectanglesOverlap(candidate, other)
      );
      if (
        overlapsStaticObject ||
        overlapsMovingObstacle ||
        !this.player.canOccupy(this.player.x, this.player.y, [candidate])
      ) {
        obstacle.direction = -obstacle.direction;
        return;
      }

      obstacle[axis] = nextPosition;
      obstacle.direction = nextDirection;
      obstacle.x = candidate.x;
      obstacle.y = candidate.y;
    });
  }

  placeMirror(index, x, y) {
    if (!this.isMirrorPlacementValid(index, x, y)) {
      this.setMirrorFeedback(index, "blocked");
      this.playSound("blocked");
      this.announce("Mirror placement blocked. Use an open tile away from the drone and devices.");
      return false;
    }

    const mirror = this.level.mirrors[index];
    mirror.x = x;
    mirror.y = y;
    this.setMirrorFeedback(index, "moved");
    this.playSound("mirror");
    this.playSound("laser");
    if (!this.refreshBeams()) {
      this.announce(`Mirror ${index + 1} moved to tile ${x + 1}, ${y + 1}.`);
    }
    return true;
  }

  setMirrorFeedback(index, feedback) {
    const mirror = this.level.mirrors[index];
    if (!mirror) return;
    mirror.feedback = feedback;
    mirror.feedbackAt = performance.now();
  }

  showHint() {
    if (this.state !== "playing" && this.state !== "paused") return;
    const hints = this.level.hints || [];
    if (hints.length === 0) {
      this.announce("No hint is available for this sector.");
      return;
    }

    this.hintIndex = (this.hintIndex + 1) % hints.length;
    const hint = `HINT ${this.hintIndex + 1}/${hints.length}: ${hints[this.hintIndex]}`;
    this.elements.hintMessage.textContent = hint;
    this.elements.hintMessage.hidden = false;
    this.announce(hint);
  }

  blockedCells() {
    return [
      ...this.level.mirrors,
      ...this.level.emitters,
      ...this.getReceivers(),
      ...this.movingObstacles
    ];
  }

  rotateMirror(index) {
    if (this.state !== "playing" || !this.level.mirrors[index]) return;
    const mirror = this.level.mirrors[index];
    const now = performance.now();
    this.updateMirrorAnimations(now);
    this.selectedMirror = index;
    mirror.slash = !mirror.slash;
    const targetAngle = mirror.slash ? -Math.PI / 4 : Math.PI / 4;
    let angleDelta = targetAngle - mirror.angle;
    if (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
    if (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
    mirror.rotationFrom = mirror.angle;
    mirror.rotationTarget = mirror.angle + angleDelta;
    mirror.rotationStartedAt = now;
    this.setMirrorFeedback(index, "rotated");
    this.playSound("mirror");
    this.playSound("laser");
    this.moves += 1;
    this.updateReadout();
    if (!this.refreshBeams()) this.announce(`Mirror ${index + 1} rotated.`);
  }

  refreshBeams() {
    this.beams = traceBeams(this.level, this.movingObstacles);
    this.beam = this.beams[0];
    this.updateSignalDisplay();
    if (this.level.receivers && this.state === "playing") this.updateObjective();
    if (this.state === "playing" && this.areReceiversSynchronized()) {
      this.state = "detecting";
      this.detectionProgress = 0;
      this.detectionStartedAt = performance.now();
      this.gateProgress = 0;
      this.player.stop();
      this.drag = null;
      this.elements.hintMessage.hidden = true;
      this.playSound("receiver");
      this.announce(this.level.receivers
        ? "All three assigned receivers are synchronized. Signal lock confirming."
        : "Receiver detected the cyan E1 beam. Signal lock confirming.");
      this.updateControls();
      return true;
    }
    return false;
  }

  updateCompletionSequence(time) {
    if (this.state === "detecting" && this.detectionStartedAt !== null) {
      const duration = this.renderer.reduceMotion ? 0 : 560;
      const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, (time - this.detectionStartedAt) / duration));
      this.detectionProgress = 1 - (1 - progress) ** 3;
      if (progress === 1) {
        this.detectionStartedAt = null;
        this.state = "opening";
        this.gateStartedAt = time;
        this.playSound("gate");
        this.announce("Signal locked. Security gate opening.");
        this.updateControls();
      }
    }

    if (this.state !== "opening" || this.gateStartedAt === null) return;
    const duration = this.renderer.reduceMotion ? 0 : 1350;
    const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, (time - this.gateStartedAt) / duration));
    this.gateProgress = 1 - (1 - progress) ** 3;
    if (progress === 1) {
      this.gateStartedAt = null;
      this.state = "complete";
      this.completedAt = time;
      const excessMoves = Math.max(0, this.moves - this.level.parMoves);
      this.levelScore = Math.max(100, 1000 - excessMoves * 150);
      this.stars = this.levelScore >= 950 ? 3 : this.levelScore >= 650 ? 2 : 1;
      this.totalScore += this.levelScore;
      this.totalStars += this.stars;
      this.updateReadout();
      this.playSound("victory");
      const timeLeft = this.countdownTotalMs > 0
        ? ` ${Math.ceil(this.countdownRemainingMs / 1000)} seconds remaining.`
        : "";
      this.announce(
        `${this.level.name} complete. ${this.stars} ${this.stars === 1 ? "star" : "stars"}, ${this.levelScore} points. Total score ${this.totalScore}.${timeLeft}`
      );
      this.updateControls();
    }
  }

  updateLevelTransition(time) {
    if (this.state !== "transition-out" && this.state !== "transition-in") return;
    const transitionState = this.state;
    const duration = this.renderer.reduceMotion ? 0 : 380;
    const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, (time - this.transitionStartedAt) / duration));
    this.transitionProgress = progress * progress * (3 - 2 * progress);
    if (progress < 1) return;

    if (transitionState === "transition-out") {
      this.levelIndex += 1;
      this.loadLevel("transition-in");
      this.transitionStartedAt = time;
      this.announce(`Entering sector ${this.levelIndex + 1}: ${this.level.name}.`);
      return;
    }

    this.state = "playing";
    this.transitionStartedAt = null;
    this.transitionName = "";
    this.updateControls();
    this.announce(`Sector ${this.levelIndex + 1}: ${this.level.name}.`);
  }

  updateMirrorAnimations(time) {
    let active = false;
    for (const mirror of this.level.mirrors) {
      if (mirror.rotationStartedAt === null) continue;
      active = true;
      const duration = this.renderer.reduceMotion ? 0 : 220;
      const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, (time - mirror.rotationStartedAt) / duration));
      const eased = 1 - (1 - progress) ** 3;
      mirror.angle = mirror.rotationFrom + (mirror.rotationTarget - mirror.rotationFrom) * eased;
      if (progress === 1) {
        mirror.angle = mirror.rotationTarget;
        mirror.rotationStartedAt = null;
      }
    }
    return active;
  }

  updateReadout() {
    this.elements.levelReadout.textContent = `${String(this.levelIndex + 1).padStart(2, "0")} / ${String(LEVELS.length).padStart(2, "0")}`;
    this.elements.levelName.textContent = this.level.name;
    this.elements.movesReadout.textContent = String(this.moves).padStart(2, "0");
    this.elements.scoreReadout.textContent = String(this.totalScore).padStart(5, "0");
    this.updateSignalDisplay();
  }

  updateAudioControls() {
    const audioControls = [
      {
        button: this.elements.audioEffects,
        enabled: this.audio.effectsEnabled,
        label: "Sound effects",
        activeText: "SFX ON",
        inactiveText: "SFX OFF"
      },
      {
        button: this.elements.audioMusic,
        enabled: this.audio.musicEnabled,
        label: "Background music",
        activeText: "MUSIC ON",
        inactiveText: "MUSIC OFF"
      }
    ];

    for (const control of audioControls) {
      control.button.disabled = !this.audio.available;
      control.button.setAttribute("aria-pressed", String(control.enabled && this.audio.available));
      control.button.setAttribute(
        "aria-label",
        this.audio.available
          ? `${control.enabled ? "Disable" : "Enable"} ${control.label.toLowerCase()}`
          : `${control.label} unavailable`
      );
      control.button.querySelector("span").textContent = this.audio.available
        ? control.enabled ? control.activeText : control.inactiveText
        : "UNAVAILABLE";
    }
  }

  toggleAudioEffects() {
    this.audio.setEffectsEnabled(!this.audio.effectsEnabled);
    this.updateAudioControls();
    if (this.audio.effectsEnabled) this.playSound("start");
  }

  toggleAudioMusic() {
    const enabled = !this.audio.musicEnabled;
    this.audio.setMusicEnabled(enabled).then(() => {
      this.audioErrorAnnounced = false;
      if (enabled && this.audio.effectsEnabled) this.audio.play("start");
    }).catch(() => this.reportAudioError());
    this.updateAudioControls();
  }

  playSound(name) {
    if (!this.audio.available || !this.audio.effectsEnabled) return;
    this.audio.unlock().then(() => {
      this.audioErrorAnnounced = false;
      this.audio.play(name);
    }).catch(() => this.reportAudioError());
  }

  reportAudioError() {
    if (this.audioErrorAnnounced) return;
    this.audioErrorAnnounced = true;
    if (this.audio.musicEnabled) {
      this.audio.setMusicEnabled(false);
      this.updateAudioControls();
    }
    this.announce("Audio could not start. Check your browser audio settings and try again.");
  }

  updateSignalDisplay() {
    const receivers = this.getReceivers();
    const activeCount = receivers.filter((receiver) => this.isReceiverActive(receiver)).length;
    const percent = receivers.length === 0 ? 0 : Math.round((activeCount / receivers.length) * 100);
    const signalState = `${activeCount}/${receivers.length}`;
    if (this.elements.energyMeter.dataset.signalState === signalState) return;

    this.elements.energyMeter.dataset.signalState = signalState;
    this.elements.energyMeter.setAttribute("aria-valuenow", String(percent));
    this.elements.energyMeter.setAttribute(
      "aria-valuetext",
      `${activeCount} of ${receivers.length} assigned receivers aligned`
    );
    this.elements.energyReadout.textContent = `${String(percent).padStart(2, "0")}%`;
    const segments = this.elements.energyMeter.querySelectorAll(".energy-segment");
    const litCount = Math.round((percent / 100) * segments.length);
    segments.forEach((segment, index) => segment.classList.toggle("is-lit", index < litCount));
  }

  updateCountdown(delta) {
    if (this.state !== "playing" || this.countdownTotalMs <= 0) return;
    const previous = this.countdownRemainingMs;
    this.countdownRemainingMs = Math.max(0, previous - Math.max(0, delta) * 1000);
    this.updateCountdownDisplay();

    if (
      !this.countdownWarningAnnounced &&
      previous > 15000 &&
      this.countdownRemainingMs <= 15000 &&
      this.countdownRemainingMs > 0
    ) {
      this.countdownWarningAnnounced = true;
      this.announce("15 seconds remaining. Complete the receiver alignment now.");
    }
    if (this.countdownRemainingMs > 0) return;

    this.state = "failed";
    this.player.stop();
    this.drag = null;
    this.updateControls();
    this.announce("Time expired. Retry Cold Current to attempt the timed objective again.");
  }

  updateCountdownDisplay() {
    const isVisible = this.state !== "title" && this.state !== "transition-out";
    this.elements.countdownTimer.hidden = !isVisible;
    if (!isVisible) return;

    const isTimed = this.countdownTotalMs > 0;
    this.elements.countdownTimer.dataset.timed = String(isTimed);
    if (!isTimed) {
      if (this.elements.countdownStatus.textContent !== "NO LIMIT") {
        this.elements.countdownStatus.textContent = "NO LIMIT";
      }
      this.elements.countdownValue.textContent = "∞";
      this.elements.countdownTimer.setAttribute("aria-label", "No time limit");
      this.elements.countdownTimer.removeAttribute("data-urgency");
      this.elements.countdownFill.style.transform = "scaleX(1)";
      return;
    }

    const seconds = Math.ceil(this.countdownRemainingMs / 1000);
    if (seconds !== this.countdownLastSecond) {
      const minutes = Math.floor(seconds / 60);
      const remainder = seconds % 60;
      this.elements.countdownValue.textContent =
        `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
      this.elements.countdownTimer.setAttribute(
        "aria-label",
        this.state === "failed"
          ? "Time expired."
          : `Time remaining: ${minutes > 0 ? `${minutes} minute${minutes === 1 ? "" : "s"} ` : ""}${remainder} second${remainder === 1 ? "" : "s"}`
      );
      this.countdownLastSecond = seconds;
    }

    const timerStatus = this.state === "failed" ? "EXPIRED" : "REMAINING";
    if (this.elements.countdownStatus.textContent !== timerStatus) {
      this.elements.countdownStatus.textContent = timerStatus;
    }
    const urgency = seconds <= 10 ? "critical" : seconds <= 20 ? "warning" : "normal";
    this.elements.countdownTimer.dataset.urgency = urgency;
    this.elements.countdownFill.style.transform = `scaleX(${this.countdownRemainingMs / this.countdownTotalMs})`;
  }

  updateControls() {
    this.elements.app.dataset.state = this.state;
    const isTitle = this.state === "title";
    const isResult = this.state === "failed" || this.state === "complete";
    const resultWasOpen = !this.elements.resultScreen.hidden;
    const backgroundInert = isTitle || isResult;
    this.elements.topbar.toggleAttribute("inert", backgroundInert);
    this.elements.gameShell.toggleAttribute("inert", backgroundInert);
    this.elements.topbar.setAttribute("aria-hidden", String(backgroundInert));
    this.elements.gameShell.setAttribute("aria-hidden", String(backgroundInert));
    this.elements.resultScreen.hidden = !isResult;
    this.elements.resultScreen.setAttribute("aria-hidden", String(!isResult));
    this.updateStartScreen(isTitle);
    this.elements.pause.hidden = this.state !== "playing" && this.state !== "paused";
    this.elements.pause.textContent = this.state === "paused" ? "Resume" : "Pause";
    this.elements.continue.hidden = this.state !== "complete" || this.isFinalLevel;
    this.elements.restart.disabled = this.state === "title";
    this.elements.restart.textContent = this.state === "failed" ? "Retry sector" : "Reset";
    this.elements.hintButton.disabled = this.state !== "playing" && this.state !== "paused";
    this.updateObjective();
    this.updateCountdownDisplay();
    if (isResult) {
      this.updateResultScreen();
      if (!resultWasOpen) this.elements.resultPrimary.focus({ preventScroll: true });
    } else if (resultWasOpen && !isTitle) {
      this.elements.canvas.focus({ preventScroll: true });
    }
  }

  updateResultScreen() {
    const failed = this.state === "failed";
    const campaignComplete = this.state === "complete" && this.isFinalLevel;
    const resultType = failed ? "failure" : campaignComplete ? "campaign" : "victory";
    const earnedStars = failed ? 0 : this.stars;
    const totalLevels = LEVELS.length;

    this.elements.resultPanel.dataset.result = resultType;
    this.elements.resultKicker.textContent = failed
      ? "MISSION FAILED // SIGNAL LOST"
      : campaignComplete
        ? "CAMPAIGN COMPLETE // ALL SIGNALS ONLINE"
        : "SECTOR VICTORY // SIGNAL CONFIRMED";
    this.elements.resultTitle.textContent = failed
      ? "Time expired"
      : campaignComplete
        ? "Signal unlocked"
        : "Circuit cleared";
    this.elements.resultMessage.textContent = failed
      ? "The receiver was not synchronized before the countdown ended. Re-route the beam and try again."
      : campaignComplete
        ? `All ${totalLevels} sectors are clear. The optical network is fully synchronized.`
        : `${this.level.name} is online. Continue to the next sector or replay this route.`;
    this.elements.resultLevelScore.textContent = this.levelScore.toLocaleString("en-US");
    this.elements.resultTotalScore.textContent = this.totalScore.toLocaleString("en-US");
    this.elements.resultStarScore.textContent = `${this.totalStars} / ${totalLevels * 3}`;
    this.elements.resultStars.setAttribute("aria-label", `Current sector: ${earnedStars} of 3 stars`);
    this.elements.resultStars.querySelectorAll(".result-star").forEach((star, index) => {
      star.classList.toggle("is-earned", index < earnedStars);
    });

    const sector = `SECTOR ${String(this.levelIndex + 1).padStart(2, "0")} / ${String(totalLevels).padStart(2, "0")}`;
    this.elements.resultDetail.textContent = failed
      ? `${sector} · TIMER EXPIRED · ${String(this.moves).padStart(2, "0")} TURNS`
      : `${sector} · ${String(this.moves).padStart(2, "0")} / ${String(this.level.parMoves).padStart(2, "0")} TURNS · ${earnedStars} / 3 STARS`;
    this.elements.resultPrimary.textContent = failed
      ? "Retry sector"
      : campaignComplete
        ? "Play again"
        : "Next sector";
    this.elements.resultReplay.textContent = failed
      ? "Restart campaign"
      : campaignComplete
        ? "Replay final sector"
        : "Replay sector";
  }

  updateObjective() {
    let phase = this.level.challenge;
    let message = this.level.objective;
    if (this.state === "title") {
      phase = "SYSTEM STANDBY";
      message = "Route the cyan E1 beam to the receiver.";
    } else if (this.state === "playing" && this.level.receivers) {
      const activeCount = this.level.receivers.filter((receiver) => this.isReceiverActive(receiver)).length;
      phase = `SYNCHRONIZATION // ${activeCount}/${this.level.receivers.length} RECEIVERS`;
      message = `${activeCount} of ${this.level.receivers.length} assigned receivers aligned. Keep every beam on target at once.`;
    } else if (this.state === "paused") {
      phase = "SYSTEM PAUSED";
      message = "Resume when you are ready to continue the alignment.";
    } else if (this.state === "opening") {
      phase = "RECEIVER ONLINE // GATE OPENING";
      message = "Signal confirmed. The security gate is lifting.";
    } else if (this.state === "detecting") {
      phase = "RECEIVER SCANNING // SIGNAL DETECTED";
      message = this.level.receivers
        ? "All three channels reached their assigned receivers. Confirming synchronization."
        : "Receiver acquired E1. Confirming the circuit.";
    } else if (this.state === "complete") {
      phase = "GATE CLEAR // OBJECTIVE COMPLETE";
      message = this.isFinalLevel
        ? "All sectors are online. Signal unlocked."
        : `${this.stars} star rating · ${this.levelScore} points. Continue to the next sector.`;
    } else if (this.state === "failed") {
      phase = "COUNTDOWN EXPIRED // SECTOR LOCKED";
      message = "Time is up. Retry Cold Current to restart the timed objective.";
    } else if (this.state === "transition-out" || this.state === "transition-in") {
      phase = "SECTOR TRANSITION";
      message = `Preparing ${this.transitionName || this.level.name}.`;
    }
    this.elements.objectiveStrip.dataset.phase = this.state;
    this.elements.objectivePhase.textContent = phase;
    this.elements.objectiveMessage.textContent = message;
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
    const notification = this.elements.notification;
    this.elements.notificationText.textContent = message;
    window.clearTimeout(this.notificationTimeout);
    notification.hidden = false;
    notification.classList.remove("is-visible");
    window.requestAnimationFrame(() => {
      if (!notification.hidden) notification.classList.add("is-visible");
    });
    this.notificationTimeout = window.setTimeout(() => {
      notification.classList.remove("is-visible");
      this.notificationTimeout = window.setTimeout(() => {
        notification.hidden = true;
        this.notificationTimeout = 0;
      }, 180);
    }, 2400);
  }

  loop(time) {
    const delta = this.lastFrameTime === null ? 0 : (time - this.lastFrameTime) / 1000;
    this.lastFrameTime = time;
    const mirrorAnimationActive = this.state === "playing" || this.state === "paused"
      ? this.updateMirrorAnimations(time)
      : false;
    this.updateCompletionSequence(time);
    this.updateLevelTransition(time);
    if (this.state === "playing") {
      this.updateCountdown(delta);
      if (this.state === "playing") {
        this.updateMovingObstacles(Math.min(delta, 0.05));
        if (this.movingObstacles.length > 0 || mirrorAnimationActive) {
          this.refreshBeams();
        }
        if (this.state === "playing") {
          const collision = this.player.update(delta, this.blockedCells());
          if (collision && !this.collisionAnnounced) {
            this.announce("The drone reached a solid obstacle.");
          }
          this.collisionAnnounced = collision;
        }
      }
    } else if (this.state === "paused" && mirrorAnimationActive) {
      this.refreshBeams();
    }
    this.renderer.render(this, time);
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    window.clearTimeout(this.startScreenTimeout);
    window.clearTimeout(this.notificationTimeout);
    this.audio.destroy();
    this.renderer.destroy();
  }
}
