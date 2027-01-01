import { advance, clamp, createRace, finish, racers } from "./engine.mjs";
import { drawScene } from "./scene.mjs";

const canvas = document.querySelector("#road");
const ctx = canvas.getContext("2d");
const stick = document.querySelector("#stick");
const setup = document.querySelector("#setup");
const choices = document.querySelector("#racers");
const hud = document.querySelector("#hud");
const driver = document.querySelector("#driver");
const progress = document.querySelector("#progress");
const overlay = document.querySelector("#overlay");
const results = document.querySelector("#results");
const outcome = document.querySelector("#outcome");
const again = document.querySelector("#again");
let character = "panda";
let race = null;
let pointer = null;
let touchSteering = 0;
const keys = new Set();
let lastTime = null;
let elapsed = 0;
const step = 1 / 120;

for (const [id, racer] of Object.entries(racers)) {
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "character";
  input.value = id;
  input.checked = id === character;
  const icon = document.createElement(id === "groundhog" ? "img" : "span");
  if (id === "groundhog") {
    icon.src = "./groundhog.svg";
    icon.alt = "";
  } else {
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = racer.icon;
  }
  const label = document.createElement("label");
  label.append(icon, racer.name, input);
  choices.append(label);
}
setup.addEventListener("change", event => {
  character = event.target.value;
  drawScene(ctx, race, character);
});

function resetStick() {
  const active = pointer;
  pointer = null;
  touchSteering = 0;
  stick.style.setProperty("--shift", "0px");
  if (active !== null && stick.hasPointerCapture(active)) stick.releasePointerCapture(active);
}
function steer(event) {
  const bounds = stick.getBoundingClientRect();
  const travel = bounds.width / 4;
  touchSteering = clamp((event.clientX - bounds.left - bounds.width / 2) / travel, -1, 1);
  stick.style.setProperty("--shift", `${touchSteering * travel}px`);
}
stick.addEventListener("pointerdown", event => {
  if (pointer !== null || event.button !== 0) return;
  event.preventDefault();
  pointer = event.pointerId;
  stick.setPointerCapture(pointer);
  steer(event);
});
stick.addEventListener("pointermove", event => {
  if (event.pointerId === pointer) steer(event);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  stick.addEventListener(type, event => {
    if (event.pointerId === pointer) resetStick();
  });
}
window.addEventListener("keydown", event => {
  if (!race || race.result || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  keys.add(event.key);
});
window.addEventListener("keyup", event => keys.delete(event.key));
window.addEventListener("blur", () => { keys.clear(); resetStick(); });

setup.addEventListener("submit", event => {
  event.preventDefault();
  race = createRace(character);
  driver.textContent = racers[character].name;
  progress.textContent = "0% · 0 bumps";
  keys.clear();
  resetStick();
  overlay.hidden = true;
  hud.hidden = stick.hidden = false;
  canvas.tabIndex = -1;
  canvas.focus({ preventScroll: true });
  lastTime = null;
  elapsed = 0;
});
again.addEventListener("click", () => {
  race = null;
  hud.hidden = results.hidden = true;
  setup.hidden = false;
  setup.querySelector(":checked").focus();
  drawScene(ctx, race, character);
});

function resize() {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  drawScene(ctx, race, character);
}
new ResizeObserver(resize).observe(canvas);

function frame(time) {
  if (lastTime !== null && race && !race.result) {
    elapsed += Math.min((time - lastTime) / 1000, .1);
    const keyboard = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    while (elapsed >= step && !race.result) {
      advance(race, pointer === null ? keyboard : touchSteering, step);
      elapsed -= step;
    }
    progress.textContent = `${Math.min(100, Math.floor(race.z / finish * 100))}% · ${race.hits} ${race.hits === 1 ? "bump" : "bumps"}`;
    drawScene(ctx, race, character);
    if (race.result) {
      outcome.textContent = race.result === "win" ? "You won the rainbow race!" : "The bunny won this time!";
      resetStick();
      stick.hidden = setup.hidden = true;
      results.hidden = overlay.hidden = false;
      again.focus({ preventScroll: true });
    }
  }
  lastTime = time;
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
