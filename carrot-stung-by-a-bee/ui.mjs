import { CarrotGame, WORLD_WIDTH, STAGE_START } from './game.mjs';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const startPanel = document.querySelector('#start-panel');
const winPanel = document.querySelector('#win-panel');
const message = document.querySelector('#message');
const leftButton = document.querySelector('#left');
const rightButton = document.querySelector('#right');
const holdButton = document.querySelector('#hold');
const game = new CarrotGame();
const pointers = new Set();
let direction = 0;
let holding = false;
let previous = performance.now();

function roundedRect(x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawCarrot(x, y, crowned = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#4c9b55';
  ctx.beginPath();
  ctx.moveTo(-12, -31); ctx.quadraticCurveTo(-26, -48, -17, -55);
  ctx.moveTo(-3, -30); ctx.quadraticCurveTo(2, -55, 12, -57);
  ctx.moveTo(8, -30); ctx.quadraticCurveTo(24, -49, 28, -38);
  ctx.fill();
  ctx.fillStyle = '#ef8d3a';
  ctx.beginPath();
  ctx.moveTo(-19, -30); ctx.quadraticCurveTo(0, -42, 19, -30);
  ctx.lineTo(10, 18); ctx.quadraticCurveTo(0, 29, -10, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#69afe2';
  ctx.fillRect(-17, -22, 34, 15);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-7, -7, 3, 0, Math.PI * 2); ctx.arc(7, -7, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26344a';
  ctx.beginPath(); ctx.arc(-7, -7, 1.5, 0, Math.PI * 2); ctx.arc(7, -7, 1.5, 0, Math.PI * 2); ctx.fill();
  if (crowned) {
    ctx.fillStyle = '#f4cf62';
    ctx.beginPath();
    ctx.moveTo(-14, -51); ctx.lineTo(-14, -64); ctx.lineTo(-5, -56); ctx.lineTo(1, -68);
    ctx.lineTo(8, -56); ctx.lineTo(15, -64); ctx.lineTo(14, -51); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawQueen(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#6a66a4';
  ctx.beginPath(); ctx.moveTo(-18, 10); ctx.lineTo(-10, -32); ctx.lineTo(10, -32); ctx.lineTo(18, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd3a3';
  ctx.beginPath(); ctx.arc(0, -44, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c95c';
  ctx.beginPath(); ctx.moveTo(-16, -58); ctx.lineTo(-16, -70); ctx.lineTo(-7, -62); ctx.lineTo(0, -74);
  ctx.lineTo(8, -62); ctx.lineTo(16, -70); ctx.lineTo(16, -58); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBee(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(-8, -8, 7, 12, -.6, 0, Math.PI * 2); ctx.ellipse(8, -8, 7, 12, .6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f1c94b';
  ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#503e34';
  ctx.fillRect(-8, -8, 5, 16); ctx.fillRect(4, -8, 5, 16);
  ctx.restore();
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#87c8df';
  ctx.fillRect(0, 0, 960, 270);
  ctx.fillStyle = '#fff7c7';
  ctx.beginPath(); ctx.arc(815, 76, 38, 0, Math.PI * 2); ctx.fill();

  const camera = game.carrotX > 560 ? game.carrotX - 560 : 0;
  ctx.save();
  ctx.translate(-camera, 0);

  // Bedroom peeks at the left of the opening.
  ctx.fillStyle = '#7a4d3f';
  ctx.fillRect(0, 240, 330, 300);
  ctx.fillStyle = '#f6d39c';
  ctx.fillRect(20, 260, 290, 170);
  ctx.fillStyle = '#815b78';
  ctx.fillRect(35, 300, 240, 85);
  ctx.fillStyle = '#f6efe2';
  ctx.fillRect(52, 286, 205, 45);

  // Forest and path.
  ctx.fillStyle = '#74a75d';
  ctx.fillRect(270, 300, WORLD_WIDTH - 270, 240);
  ctx.fillStyle = '#d5b982';
  ctx.beginPath(); ctx.moveTo(270, 540); ctx.quadraticCurveTo(520, 420, 960, 540); ctx.closePath(); ctx.fill();

  for (let i = 0; i < 34; i++) {
    const x = 300 + i * 48;
    const y = 330 + (i % 3) * 38;
    ctx.fillStyle = i % 2 ? '#315c3d' : '#42784d';
    ctx.beginPath(); ctx.moveTo(x - 32, y + 40); ctx.lineTo(x, y - 75); ctx.lineTo(x + 32, y + 40); ctx.closePath(); ctx.fill();
  }

  // Triangle stage in the woods.
  const stageX = STAGE_START;
  ctx.fillStyle = '#7d553d';
  ctx.fillRect(stageX - 80, 355, 160, 18);
  ctx.fillStyle = '#ef8e62';
  ctx.beginPath(); ctx.moveTo(stageX, 238); ctx.lineTo(stageX - 120, 423); ctx.lineTo(stageX + 120, 423); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f8dda0';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(stageX, 238); ctx.lineTo(stageX - 120, 423); ctx.moveTo(stageX, 238); ctx.lineTo(stageX + 120, 423); ctx.stroke();
  ctx.fillStyle = '#f4cf62';
  ctx.beginPath(); ctx.arc(stageX, 423, 10, 0, Math.PI * 2); ctx.fill();

  drawBee(game.beeX, 330);
  drawQueen(game.queenX, 500);
  drawCarrot(game.carrotX, 500);
  ctx.restore();

  if (game.phase === 'playing' && game.atStage()) {
    ctx.fillStyle = 'rgba(255, 248, 220, 0.9)';
    roundedRect(590, 72, 320, 62, 12, 'rgba(255,248,220,.92)');
    ctx.fillStyle = '#2f3b2e';
    ctx.textAlign = 'center';
    ctx.font = '700 22px Georgia';
    ctx.fillText('Hold the stage button!', 750, 110);
  }
}

function setMessage() {
  if (game.phase === 'won') message.textContent = 'The Queen and carrot win!';
  else if (game.atStage()) message.textContent = `Triangle found — hold for ${Math.max(0, 2.5 - game.holdTime).toFixed(1)} more seconds!`;
  else if (game.carrotX > 500) message.textContent = 'Follow the path into the woods.';
  else message.textContent = 'Walk outside to the triangle stage.';
  holdButton.disabled = !game.atStage();
}

function bindHold(button, onPress, onRelease) {
  button.addEventListener('pointerdown', event => {
    event.preventEvent?.();
    button.setPointerCapture?.(event.pointerId);
    pointers.add(event.pointerId);
    onPress();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      pointers.delete(event.pointerId);
      onRelease();
    });
  }
}

bindHold(leftButton, () => { direction = -1; }, () => { direction = pointers.size ? direction : 0; });
bindHold(rightButton, () => { direction = 1; }, () => { direction = pointers.size ? direction : 0; });
bindHold(holdButton, () => { holding = true; holdButton.classList.add('is-holding'); }, () => {
  holding = false;
  holdButton.classList.remove('is-holding');
  game.release();
});

window.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') direction = -1;
  if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') direction = 1;
  if (event.key === ' ' || event.key === 'ArrowDown') {
    event.preventDefault();
    if (game.atStage()) holding = true;
  }
});
window.addEventListener('keyup', event => {
  if (['ArrowLeft', 'a', 'A', 'ArrowRight', 'd', 'D'].includes(event.key)) direction = 0;
  if (event.key === ' ' || event.key === 'ArrowDown') {
    holding = false;
    game.release();
  }
});

document.querySelector('#start').addEventListener('click', () => {
  startPanel.hidden = true;
  game.start();
});
document.querySelector('#again').addEventListener('click', () => {
  winPanel.hidden = true;
  startPanel.hidden = false;
  game.reset();
});

function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (game.phase === 'playing') {
    game.step(dt, direction);
    if (holding) game.hold(dt);
    if (game.phase === 'won') {
      winPanel.hidden = false;
    }
  }
  drawScene();
  setMessage();
  requestAnimationFrame(frame);
}

drawScene();
requestAnimationFrame(frame);
