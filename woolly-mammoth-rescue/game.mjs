import { Game, VIEW, GROUND, WORLD_WIDTH, ARENA_X } from './engine.mjs';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const startButton = document.getElementById('start');
const game = new Game();
const input = { left: false, right: false, jump: false, laser: false };
const RAINBOW = ['#ff5d5d', '#ffb84d', '#fff35c', '#6ee37a', '#5db8ff', '#c58cff'];
const WALL_FILL = { green: '#3fbf55', purple: '#8e4fd6' };
let camera = 0;
let shake = 0;
let audio;

const keyMap = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  KeyX: 'laser', KeyF: 'laser', KeyJ: 'laser',
};

addEventListener('keydown', event => {
  if (event.code === 'Enter' && !overlay.hidden) { begin(); return; }
  const key = keyMap[event.code];
  if (!key) return;
  event.preventDefault();
  input[key] = true;
});
addEventListener('keyup', event => {
  const key = keyMap[event.code];
  if (key) input[key] = false;
});
addEventListener('blur', () => { for (const k in input) input[k] = false; });

for (const button of document.querySelectorAll('[data-key]')) {
  const key = button.dataset.key;
  const set = down => event => {
    event.preventDefault();
    input[key] = down;
    button.classList.toggle('down', down);
  };
  button.addEventListener('pointerdown', set(true));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, set(false));
}

startButton.addEventListener('click', begin);

function begin() {
  audio ??= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume?.();
  game.start();
  overlay.hidden = true;
  canvas.focus?.();
}

const SOUNDS = {
  jump: [[420, 0.08, 'square', 700]],
  laser: [[1200, 0.08, 'sawtooth', 500]],
  gem: [[660, 0.1], [880, 0.1, 'triangle', 0, 0.1], [1320, 0.2, 'triangle', 0, 0.2]],
  switch: [[300, 0.1, 'square'], [600, 0.2, 'square', 0, 0.1]],
  stomp: [[200, 0.12, 'square', 90]],
  bones: [[500, 0.1, 'triangle', 200]],
  smash: [[150, 0.12, 'sawtooth', 60]],
  clang: [[900, 0.06, 'square']],
  hurt: [[300, 0.25, 'sawtooth', 80]],
  rumble: [[60, 0.4, 'sawtooth', 40]],
  crash: [[90, 0.25, 'sawtooth', 30]],
  roar: [[110, 0.6, 'sawtooth', 60]],
  fire: [[180, 0.5, 'sawtooth', 120]],
  swoosh: [[700, 0.1, 'triangle', 200]],
  free: [[523, 0.15], [659, 0.15, 'triangle', 0, 0.15], [784, 0.3, 'triangle', 0, 0.3]],
  win: [[784, 0.2], [988, 0.2, 'triangle', 0, 0.2], [1175, 0.4, 'triangle', 0, 0.4]],
};

function play(name) {
  if (!audio) return;
  for (const [freq, length, type = 'triangle', to = 0, delay = 0] of SOUNDS[name] ?? []) {
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.step(dt, input);
  for (const event of game.drainEvents()) {
    play(event);
    if (event === 'crash' || event === 'roar') shake = 0.3;
    if (event === 'win') showWin();
  }
  if (shake > 0) shake -= dt;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function showWin() {
  overlay.querySelector('h1').textContent = 'You rescued the babies!';
  overlayText.textContent = `Mama Mammoth beat Will the dragon and all three babies are safe${game.deaths ? ` (tries: ${game.deaths + 1})` : ' without losing once'}!`;
  startButton.textContent = 'Play again';
  overlay.hidden = false;
}

function draw() {
  const p = game.player;
  const target = p.x + p.w / 2 - VIEW.w * 0.4;
  camera += (Math.max(0, Math.min(WORLD_WIDTH - VIEW.w, target)) - camera) * 0.2;
  const t = game.time;
  ctx.save();
  drawSky();
  const sx = shake > 0 ? Math.sin(t * 90) * 6 : 0;
  ctx.translate(-Math.round(camera) + sx, 0);
  drawHills();
  drawCave();
  drawTree();
  drawGround();
  game.platforms.forEach(drawPlatform);
  game.switches.forEach(drawSwitch);
  game.walls.forEach(drawWall);
  drawGem();
  game.rocks.forEach(drawRock);
  game.barrels.forEach(drawBarrel);
  game.enemies.forEach(e => (e.type === 'sword' ? drawSwordGuy(e) : drawSkeleton(e)));
  drawDragon();
  drawCagesAndBabies();
  drawMammoth(p);
  game.flames.forEach(drawFlame);
  game.lasers.forEach(drawLaser);
  ctx.restore();
  drawHud();
}

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  const arena = Math.max(0, Math.min(1, (camera - 2800) / 800));
  sky.addColorStop(0, arena > 0.5 ? '#3a1d4f' : '#5a7fd6');
  sky.addColorStop(1, arena > 0.5 ? '#e0743c' : '#bfe3ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawHills() {
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 12; i++) {
    const x = i * 420 + camera * 0.6 + 80;
    ctx.beginPath();
    ctx.ellipse(x, 70 + (i % 3) * 25, 60, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40, 60 + (i % 3) * 25, 40, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1ff';
  for (let i = 0; i < 16; i++) {
    const x = i * 320 + camera * 0.4 - 100;
    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x + 160, GROUND - 200 - (i % 3) * 40);
    ctx.lineTo(x + 320, GROUND);
    ctx.fill();
  }
  ctx.fillStyle = '#8fb3c9';
  for (let i = 0; i < 16; i++) {
    const x = i * 320 + camera * 0.4 - 100;
    ctx.beginPath();
    ctx.moveTo(x + 40, GROUND);
    ctx.lineTo(x + 160, GROUND - 120 - (i % 3) * 24);
    ctx.lineTo(x + 280, GROUND);
    ctx.fill();
  }
}

function drawCave() {
  const { from, to } = game.cave;
  ctx.fillStyle = 'rgba(40,30,50,0.55)';
  ctx.fillRect(from, 0, to - from, GROUND);
  ctx.fillStyle = '#4a3b52';
  ctx.fillRect(from, 0, to - from, 100);
  ctx.beginPath();
  for (let x = from; x <= to; x += 40) {
    ctx.moveTo(x, 100);
    ctx.lineTo(x + 20, 112 + ((x / 40) % 3) * 6);
    ctx.lineTo(x + 40, 100);
  }
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(0, GROUND, WORLD_WIDTH, VIEW.h - GROUND);
  ctx.fillStyle = '#f2f7fb';
  ctx.fillRect(0, GROUND, WORLD_WIDTH, 10);
  ctx.fillStyle = '#5a3c22';
  for (let x = 0; x < WORLD_WIDTH; x += 60) ctx.fillRect(x + 20, GROUND + 30 + (x % 120) / 6, 14, 6);
}

function drawPlatform(pl) {
  ctx.fillStyle = '#7d5a3a';
  ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
  ctx.fillStyle = '#f2f7fb';
  ctx.fillRect(pl.x, pl.y, pl.w, 6);
}

function wallFill(color, x, y, h) {
  if (color !== 'rainbow') return WALL_FILL[color];
  const g = ctx.createLinearGradient(x, y, x, y + h);
  RAINBOW.forEach((c, i) => g.addColorStop(i / (RAINBOW.length - 1), c));
  return g;
}

function drawSwitch(sw) {
  const h = sw.pressed ? 4 : 12;
  ctx.fillStyle = '#333';
  ctx.fillRect(sw.x - 4, sw.y - 4, sw.w + 8, 4);
  ctx.fillStyle = wallFill(sw.color, sw.x, sw.y - h, h);
  ctx.beginPath();
  ctx.roundRect(sw.x, sw.y - h - 4, sw.w, h, 4);
  ctx.fill();
  if (!sw.pressed) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui';
    ctx.textAlign = 'center';
    const bob = Math.sin(game.time * 5) * 4;
    ctx.fillText('▼', sw.x + sw.w / 2, sw.y - 26 + bob);
  }
}

function drawWall(wall) {
  const height = GROUND * (1 - wall.openT);
  if (height <= 0) return;
  const y = GROUND - height;
  ctx.fillStyle = wallFill(wall.color, wall.x, 0, GROUND);
  ctx.fillRect(wall.x, y, wall.w, height);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let by = GROUND - 30; by > y; by -= 30) {
    ctx.strokeRect(wall.x + 2, by, wall.w - 4, 30);
  }
}

function drawGem() {
  const gem = game.gem;
  if (gem.taken) return;
  const cx = gem.x + gem.w / 2;
  const cy = gem.y + gem.h / 2 + Math.sin(game.time * 4) * 4;
  ctx.save();
  ctx.shadowColor = '#ff4f9a';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ff4f9a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16);
  ctx.lineTo(cx + 14, cy - 4);
  ctx.lineTo(cx, cy + 16);
  ctx.lineTo(cx - 14, cy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd1e6';
  ctx.fillRect(cx - 4, cy - 8, 5, 5);
  ctx.restore();
}

function drawRock(r) {
  if (r.state === 'hidden' || r.state === 'gone') return;
  const wobble = r.state === 'shaking' ? Math.sin(game.time * 80) * 3 : 0;
  ctx.fillStyle = r.state === 'landed' ? '#6d6470' : '#8b8291';
  ctx.beginPath();
  if (r.state === 'landed') {
    ctx.ellipse(r.x, GROUND - 10, 26, 12, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(r.x - r.w / 2 + wobble, r.y);
    ctx.lineTo(r.x + r.w / 2 + wobble, r.y);
    ctx.lineTo(r.x + wobble, r.y + r.h);
  }
  ctx.fill();
  if (r.state === 'shaking') {
    ctx.fillStyle = '#fff35c';
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('!', r.x, r.y + r.h + 26);
  }
}

function drawBarrel(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.spin);
  ctx.fillStyle = '#9a5b2a';
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4b2a12';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-b.r, 0);
  ctx.lineTo(b.r, 0);
  ctx.moveTo(0, -b.r);
  ctx.lineTo(0, b.r);
  ctx.stroke();
  ctx.restore();
}

function drawSkeleton(e) {
  ctx.save();
  if (!e.alive) {
    if (e.deadTime > 1) { ctx.restore(); return; }
    ctx.globalAlpha = 1 - e.deadTime;
    ctx.fillStyle = '#f4f1e6';
    for (let i = 0; i < 5; i++) ctx.fillRect(e.x + i * 9 - 4, GROUND - 6 - ((i * 7) % 5), 14, 5);
    ctx.restore();
    return;
  }
  const step = Math.sin(game.time * 10) * 6;
  ctx.strokeStyle = '#f4f1e6';
  ctx.fillStyle = '#f4f1e6';
  ctx.lineWidth = 5;
  const cx = e.x + e.w / 2;
  ctx.beginPath();
  ctx.arc(cx, e.y + 13, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.fillRect(cx - 7 + e.dir * 2, e.y + 9, 5, 5);
  ctx.fillRect(cx + 2 + e.dir * 2, e.y + 9, 5, 5);
  ctx.beginPath();
  ctx.moveTo(cx, e.y + 26);
  ctx.lineTo(cx, e.y + 48);
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(cx - 10, e.y + 31 + i * 6);
    ctx.lineTo(cx + 10, e.y + 31 + i * 6);
  }
  ctx.moveTo(cx, e.y + 48);
  ctx.lineTo(cx - 8 + step, e.y + e.h);
  ctx.moveTo(cx, e.y + 48);
  ctx.lineTo(cx + 8 - step, e.y + e.h);
  ctx.moveTo(cx - 10, e.y + 32);
  ctx.lineTo(cx - 16 - step, e.y + 46);
  ctx.moveTo(cx + 10, e.y + 32);
  ctx.lineTo(cx + 16 + step, e.y + 46);
  ctx.stroke();
  ctx.restore();
}

function drawSwordGuy(e) {
  if (!e.alive && e.deadTime > 1) return;
  ctx.save();
  if (!e.alive) ctx.globalAlpha = 1 - e.deadTime;
  const cx = e.x + e.w / 2;
  ctx.fillStyle = e.flash > 0 ? '#fff' : '#8d96a6';
  ctx.fillRect(e.x + 6, e.y + 24, e.w - 12, 34);
  ctx.fillStyle = '#5c6472';
  ctx.fillRect(e.x + 8, e.y + 58, 10, 18);
  ctx.fillRect(e.x + e.w - 18, e.y + 58, 10, 18);
  ctx.fillStyle = e.flash > 0 ? '#fff' : '#b5bdc9';
  ctx.beginPath();
  ctx.arc(cx, e.y + 14, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.fillRect(cx - 10 + e.dir * 3, e.y + 11, 20, 4);
  ctx.fillStyle = '#e0303c';
  ctx.fillRect(cx - 3, e.y - 8, 6, 10);
  const angle = e.swing === 'windup' ? -2.2 : e.swing === 'strike' ? 0 : -0.8;
  ctx.translate(e.dir > 0 ? e.x + e.w - 4 : e.x + 4, e.y + 34);
  ctx.scale(e.dir, 1);
  ctx.rotate(angle);
  ctx.fillStyle = '#e8edf5';
  ctx.fillRect(0, -3, 52, 6);
  ctx.fillStyle = '#c9a23a';
  ctx.fillRect(-4, -8, 6, 16);
  ctx.restore();
}

function drawDragon() {
  const d = game.dragon;
  ctx.save();
  if (d.state === 'defeated') ctx.globalAlpha = 0.6;
  if (d.state === 'hurt' && Math.floor(game.time * 15) % 2) ctx.globalAlpha = 0.35;
  const cx = d.x + d.w / 2;
  ctx.translate(cx, d.y);
  ctx.scale(d.facing, 1);
  if (d.state === 'defeated') {
    ctx.translate(0, d.h);
    ctx.scale(1, 0.55);
    ctx.translate(0, -d.h);
  }
  const flap = d.state === 'sleep' ? 0 : Math.sin(game.time * 6) * 14;
  ctx.fillStyle = '#1f8a4c';
  ctx.beginPath();
  ctx.moveTo(-30, 30);
  ctx.lineTo(-90, -40 - flap);
  ctx.lineTo(-10, 10);
  ctx.lineTo(10, -30 - flap);
  ctx.lineTo(30, 30);
  ctx.fill();
  ctx.fillStyle = '#2fb866';
  ctx.beginPath();
  ctx.moveTo(-90, 80);
  ctx.lineTo(-140, 60);
  ctx.lineTo(-100, 100);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-10, 75, 85, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath();
  ctx.ellipse(0, 95, 55, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f8a4c';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-70 + i * 30, 30 - (i === 0 ? 0 : 4));
    ctx.lineTo(-58 + i * 30, 8);
    ctx.lineTo(-46 + i * 30, 30);
    ctx.fill();
  }
  ctx.fillStyle = '#2fb866';
  ctx.fillRect(-60, 110, 26, 20);
  ctx.fillRect(30, 110, 26, 20);
  ctx.beginPath();
  ctx.moveTo(50, 60);
  ctx.lineTo(80, 30);
  ctx.lineTo(100, 50);
  ctx.lineTo(70, 85);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(100, 50, 30, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.state === 'windup' || d.state === 'fire' ? '#ff9b2f' : '#145c33';
  ctx.fillRect(108, 58, 22, d.state === 'fire' ? 10 : 4);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(104, 40, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.state === 'sleep' ? '#2fb866' : '#c21d1d';
  ctx.beginPath();
  ctx.arc(106, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.moveTo(86, 28);
  ctx.lineTo(80, 8);
  ctx.lineTo(94, 26);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#3a1d4f';
  ctx.lineWidth = 4;
  const label = d.state === 'sleep' ? 'Will  z z z' : d.state === 'defeated' ? 'Will (beaten!)' : 'Will';
  ctx.strokeText(label, cx, d.y - 50);
  ctx.fillText(label, cx, d.y - 50);
  if (d.state !== 'sleep' && d.state !== 'defeated') {
    for (let i = 0; i < 3; i++) heart(cx - 26 + i * 26, d.y - 30, 9, i < d.hp ? '#ff4f5e' : '#4a3a55');
  }
}

function drawTree() {
  const x = game.tree.x;
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(x - 30, 150, 60, GROUND - 150);
  ctx.fillRect(x - 170, 180, 340, 16);
  ctx.fillStyle = '#2d1f3a';
  ctx.beginPath();
  ctx.ellipse(x, 120, 190, 90, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c21d1d';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(x - 140 + i * 56, 90 + (i % 2) * 30, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('Dragon Tree', x, 150);
}

function drawCagesAndBabies() {
  game.babies.forEach((baby, i) => {
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(baby.cageX, 196);
    ctx.lineTo(baby.cageX, baby.cageY - 22);
    ctx.stroke();
    drawBaby(baby, i);
    drawCage(baby.cageX, baby.cageY, baby.freed);
  });
}

function drawCage(x, y, open) {
  ctx.strokeStyle = '#c9c9d6';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 28, y - 22, 56, 54);
  if (open) {
    ctx.strokeStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(x - 28, y + 32);
    ctx.lineTo(x - 50, y + 52);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  for (let bx = x - 18; bx <= x + 18; bx += 12) {
    ctx.moveTo(bx, y - 22);
    ctx.lineTo(bx, y + 32);
  }
  ctx.stroke();
}

function drawBaby(baby, i) {
  const y = baby.freed ? baby.y : baby.cageY - 6;
  const wiggle = baby.freed ? 0 : Math.sin(game.time * 3 + i) * 2;
  mammothShape(baby.x - 22 + wiggle, y, 44, 34, baby.freed ? 1 : -1, '#a8774d', false, game.time * 8 + i);
}

function drawMammoth(p) {
  if (p.invuln > 0 && !p.dead && Math.floor(game.time * 12) % 2) return;
  ctx.save();
  if (p.dead) ctx.globalAlpha = 0.5;
  const moving = Math.abs(p.vx) > 1 && p.onGround;
  mammothShape(p.x, p.y, p.w, p.h, p.facing, '#7a4a2b', p.laser, moving ? game.time * 12 : 0);
  ctx.restore();
}

function mammothShape(x, y, w, h, facing, fur, laser, walk) {
  ctx.save();
  ctx.translate(x + w / 2, y);
  ctx.scale(facing * (w / 76), h / 64);
  const legSwing = Math.sin(walk) * 4;
  ctx.fillStyle = shade(fur, -20);
  ctx.fillRect(-30 + legSwing, 44, 12, 20);
  ctx.fillRect(14 - legSwing, 44, 12, 20);
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(-4, 30, 34, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade(fur, 25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -30; i < 20; i += 8) {
    ctx.moveTo(i, 14);
    ctx.lineTo(i - 3, 26);
  }
  ctx.stroke();
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.arc(24, 18, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(fur, -15);
  ctx.beginPath();
  ctx.moveTo(34, 22);
  ctx.quadraticCurveTo(46, 34, 40, 52);
  ctx.lineTo(34, 52);
  ctx.quadraticCurveTo(38, 36, 28, 28);
  ctx.fill();
  ctx.strokeStyle = '#fff8ec';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(30, 30);
  ctx.quadraticCurveTo(46, 44, 54, 30);
  ctx.stroke();
  ctx.fillStyle = laser ? '#ff2d2d' : '#1b1b1b';
  if (laser) {
    ctx.shadowColor = '#ff2d2d';
    ctx.shadowBlur = 10;
  }
  ctx.beginPath();
  ctx.arc(30, 14, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFlame(f) {
  const r = 14 + Math.sin(game.time * 30 + f.x) * 3;
  const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
  g.addColorStop(0, '#fff6a0');
  g.addColorStop(0.5, '#ff9b2f');
  g.addColorStop(1, 'rgba(230,40,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawLaser(l) {
  ctx.save();
  ctx.strokeStyle = '#ff2d2d';
  ctx.shadowColor = '#ff2d2d';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(l.x - l.dir * 40, l.y);
  ctx.lineTo(l.x, l.y);
  ctx.stroke();
  ctx.restore();
}

function heart(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.4, y - size * 0.1, x - size * 0.6, y - size, x, y - size * 0.3);
  ctx.bezierCurveTo(x + size * 0.6, y - size, x + size * 1.4, y - size * 0.1, x, y + size * 0.9);
  ctx.fill();
}

function drawHud() {
  ctx.fillStyle = 'rgba(20,12,40,0.6)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 330, 46, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) heart(34 + i * 34, 33, 12, i < game.hearts ? '#ff4f5e' : '#4a3a55');
  ctx.font = 'bold 18px system-ui';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.fillText(`Babies ${game.freedCount()}/3`, 140, 40);
  ctx.fillStyle = game.player.laser ? '#ff4f5e' : '#776688';
  ctx.fillText(game.player.laser ? '👀 Laser' : '👀 —', 250, 40);

  const next = game.switches.find(s => !s.pressed);
  if (next && game.phase === 'playing') {
    ctx.fillStyle = 'rgba(20,12,40,0.6)';
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 220, 10, 210, 46, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(`Find the ${next.color} switch`, VIEW.w - 24, 40);
  } else if (game.player.x > ARENA_X - 400 && game.player.x < ARENA_X && game.phase === 'playing') {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText('Dragon Tree →', VIEW.w - 24, 40);
  }

  if (game.noticeTime > 0 && game.notice) {
    ctx.font = 'bold 20px system-ui';
    ctx.textAlign = 'center';
    const width = Math.min(VIEW.w - 40, ctx.measureText(game.notice).width + 40);
    ctx.globalAlpha = Math.min(1, game.noticeTime * 2);
    ctx.fillStyle = 'rgba(20,12,40,0.75)';
    ctx.beginPath();
    ctx.roundRect(VIEW.w / 2 - width / 2, 70, width, 40, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(game.notice, VIEW.w / 2, 97, VIEW.w - 60);
    ctx.globalAlpha = 1;
  }
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const c = shift => Math.max(0, Math.min(255, ((n >> shift) & 255) + amount));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}
