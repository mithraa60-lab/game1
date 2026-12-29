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
  levelReadout: document.querySelector("#level-readout"),
  movesReadout: document.querySelector("#moves-readout"),
  status: document.querySelector("#state-message"),
  start: document.querySelector("#start-button"),
  restart: document.querySelector("#restart-button"),
  pause: document.querySelector("#pause-button"),
  continue: document.querySelector("#continue-button")
};

for (const [name, element] of Object.entries(elements)) {
  if (!element) throw new Error(`Laser Lock is missing the "${name}" interface element.`);
}

const renderer = new Renderer(canvas, particleCanvas);
new Game(renderer, elements);
