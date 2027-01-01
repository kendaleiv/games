import { CHARACTERS, FINISH, TRACKS, createRace, jump, update } from "./engine.mjs";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const setup = document.querySelector("#setup");
const status = document.querySelector("#status");
const jumpButton = document.querySelector("#jump");
const choose = document.querySelector("#choose");
let race = null;
let lastTime = null;
let accumulated = 0;
const step = 1000 / 60;

function draw() {
  const track = race?.track || "rainbow";
  const jungle = track === "jungle";
  const camera = race ? Math.max(0, race.x - 180) : 0;
  ctx.fillStyle = jungle ? "#a4dbad" : "#b9e8ff";
  ctx.fillRect(0, 0, 960, 440);
  if (jungle) {
    ctx.fillStyle = "#498d55";
    for (let x = -100; x < 1100; x += 125) {
      const offset = (camera * .25) % 125;
      ctx.beginPath();
      ctx.arc(x - offset, 155, 90, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#317343";
    ctx.fillRect(0, 215, 960, 100);
  } else {
    ctx.fillStyle = "#fff";
    for (let x = -100; x < 1100; x += 230) {
      const offset = (camera * .2) % 230;
      ctx.beginPath();
      ctx.ellipse(x - offset, 100, 65, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const colors = ["#ff758c", "#ffba69", "#ffe875", "#8adea0", "#91cfff", "#bf9af3"];
    colors.forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(0, 230 + i * 15, 960, 15); });
  }
  ctx.fillStyle = jungle ? "#8d6343" : "#eddfff";
  ctx.fillRect(0, 320, 960, 120);
  ctx.fillStyle = jungle ? "#64aa60" : "#ff9db7";
  ctx.fillRect(0, 315, 960, 12);

  for (const x of TRACKS[track].bamboo) {
    const screenX = x - camera;
    if (screenX < -40 || screenX > 1000) continue;
    ctx.fillStyle = "#277d3b";
    ctx.fillRect(screenX - 10, 260, 20, 55);
    ctx.fillStyle = "#91db64";
    ctx.fillRect(screenX - 10, 274, 20, 5);
    ctx.fillRect(screenX - 10, 293, 20, 5);
    ctx.beginPath();
    ctx.ellipse(screenX + 17, 267, 16, 6, -.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const finishX = FINISH - camera;
  if (finishX < 1000) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(finishX, 155, 8, 160);
    ctx.fillStyle = "#222";
    ctx.font = "bold 28px system-ui";
    ctx.fillText("🏁", finishX, 175);
  }
  ctx.textAlign = "center";
  ctx.font = "52px system-ui";
  ctx.fillText("🐰", (race?.rivalX ?? 80) - camera, 320);
  ctx.fillText(CHARACTERS[race?.character || "panda"], (race?.x ?? 120) - camera, 350 - (race?.height || 0));
  ctx.textAlign = "left";
  ctx.font = "bold 22px system-ui";
  ctx.fillStyle = "#173044";
  ctx.fillText(TRACKS[track].name, 20, 32);
  if (race) ctx.fillText(`${Math.min(100, Math.floor(race.x / FINISH * 100))}% to finish`, 20, 60);
}

setup.addEventListener("submit", event => {
  event.preventDefault();
  const selection = new FormData(setup);
  race = createRace(selection.get("track"), selection.get("character"));
  setup.hidden = true;
  choose.hidden = true;
  jumpButton.disabled = false;
  status.textContent = `${TRACKS[race.track].name} started! Jump over the bamboo.`;
  lastTime = null;
  accumulated = 0;
  draw();
  jumpButton.focus();
});

function doJump() {
  if (race) jump(race);
}
jumpButton.addEventListener("click", doJump);
document.addEventListener("keydown", event => {
  if (event.code === "Space" && race && !race.result && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    if (!event.repeat) doJump();
  }
});
choose.addEventListener("click", () => {
  race = null;
  setup.hidden = false;
  choose.hidden = true;
  jumpButton.disabled = true;
  status.textContent = "Choose a character and track to start.";
  draw();
  setup.querySelector("input:checked").focus();
});

function frame(time) {
  if (lastTime !== null && race && !race.result) {
    accumulated += Math.min(time - lastTime, 100);
    while (accumulated >= step && !race.result) {
      update(race);
      accumulated -= step;
    }
    if (race.result) {
      status.textContent = race.result === "win" ? "You won the race! 🎉" : "The bunny won this time!";
      jumpButton.disabled = true;
      choose.hidden = false;
    }
    draw();
  }
  lastTime = time;
  requestAnimationFrame(frame);
}
draw();
requestAnimationFrame(frame);
