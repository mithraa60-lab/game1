import { Game } from "./game.js";
import { Renderer } from "./renderer.js";

const canvas = document.querySelector("#game-canvas");
const particleCanvas = document.querySelector("#particle-canvas");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Laser Lock could not find its game canvas.");
}
if (!(particleCanvas instanceof HTMLCanvasElement)) {
  throw new Error("Laser Lock could not find its particle canvas.");
}

const elements = {
  canvas,
  app: document.querySelector(".app"),
  topbar: document.querySelector(".topbar"),
  gameShell: document.querySelector(".game-shell"),
  startScreen: document.querySelector("#start-screen"),
  tutorialScreen: document.querySelector("#tutorial-screen"),
  tutorialOpen: document.querySelector("#tutorial-open-button"),
  tutorialClose: document.querySelector("#tutorial-close-button"),
  tutorialPrevious: document.querySelector("#tutorial-previous-button"),
  tutorialNext: document.querySelector("#tutorial-next-button"),
  tutorialStepNumber: document.querySelector("#tutorial-step-number"),
  tutorialCurrentPage: document.querySelector("#tutorial-current-page"),
  tutorialProgress: document.querySelector("#tutorial-progress-fill"),
  tutorialSlides: Array.from(document.querySelectorAll("[data-tutorial-slide]")),
  levelReadout: document.querySelector("#level-readout"),
  levelName: document.querySelector("#level-name"),
  movesReadout: document.querySelector("#moves-readout"),
  scoreReadout: document.querySelector("#score-readout"),
  energyMeter: document.querySelector("#energy-meter"),
  energyReadout: document.querySelector("#energy-readout"),
  objectiveStrip: document.querySelector(".objective-strip"),
  objectivePhase: document.querySelector("#objective-phase"),
  objectiveMessage: document.querySelector("#objective-message"),
  countdownTimer: document.querySelector("#countdown-timer"),
  countdownValue: document.querySelector("#countdown-value"),
  countdownStatus: document.querySelector("#countdown-status"),
  countdownFill: document.querySelector("#countdown-fill"),
  notification: document.querySelector("#game-notification"),
  notificationText: document.querySelector("#game-notification-text"),
  hintMessage: document.querySelector("#hint-message"),
  hintButton: document.querySelector("#hint-button"),
  audioEffects: document.querySelector("#audio-effects-toggle"),
  audioMusic: document.querySelector("#audio-music-toggle"),
  status: document.querySelector("#state-message"),
  start: document.querySelector("#start-button"),
  restart: document.querySelector("#restart-button"),
  pause: document.querySelector("#pause-button"),
  continue: document.querySelector("#continue-button"),
  resultScreen: document.querySelector("#result-screen"),
  resultPanel: document.querySelector("#result-panel"),
  resultKicker: document.querySelector("#result-kicker"),
  resultTitle: document.querySelector("#result-title"),
  resultMessage: document.querySelector("#result-message"),
  resultStars: document.querySelector("#result-stars"),
  resultLevelScore: document.querySelector("#result-level-score"),
  resultTotalScore: document.querySelector("#result-total-score"),
  resultStarScore: document.querySelector("#result-star-score"),
  resultDetail: document.querySelector("#result-detail"),
  resultPrimary: document.querySelector("#result-primary-button"),
  resultReplay: document.querySelector("#result-replay-button")
};

for (const [name, element] of Object.entries(elements)) {
  if (!element) throw new Error(`Laser Lock is missing the "${name}" interface element.`);
}

const renderer = new Renderer(canvas, particleCanvas);
new Game(renderer, elements);
