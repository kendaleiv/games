import { advance, clamp, createRace, inFirst, LAP_LENGTH, LAPS, racers, tracks } from './race.mjs';
import { createScene } from './scene.mjs';

const byId = id => document.getElementById(id);
const garage = byId('garage');
const cockpit = byId('cockpit');
const results = byId('results');
const trackHint = byId('track-hint');
const stick = byId('stick');
const knob = byId('knob');
const callout = byId('callout');
const circuit = byId('circuit');
const lap = byId('lap');
const place = byId('place');
const speed = byId('speed');
const progress = document.querySelector('#progress i');
const render = createScene(byId('world'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const randomTrack = { name: 'Random', region: 'Surprise me', icon: '🎲', hint: 'Draw one of the three tracks at random.' };
const STEP = 1 / 120;
const COUNTDOWN = 2.4;

let driver = racers[0];
let course = tracks[0];
let race = null;
let countdown = 0;
let previewTime = 0;
let previousFrame;
let accumulator = 0;
let pointer = null;
let touchSteering = 0;
const keys = new Set();

function addChoices(container, options, selected, onChange) {
  for (const option of options) {
    const label = document.createElement('label');
    label.className = 'choice';
    label.style.setProperty('--option', option.color ?? option.accent ?? 'var(--gold)');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = container.id;
    input.checked = option === selected;
    input.addEventListener('change', () => onChange(option));
    const tile = document.createElement('span');
    tile.className = 'tile';
    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = option.icon;
    const name = document.createElement('strong');
    name.textContent = option.name;
    const subtitle = document.createElement('small');
    subtitle.textContent = option.species ?? option.region;
    tile.append(icon, name, subtitle);
    label.append(input, tile);
    container.append(label);
  }
}

addChoices(byId('racers'), racers, driver, option => { driver = option; });
addChoices(byId('tracks'), [...tracks, randomTrack], course, option => {
  course = option;
  trackHint.textContent = option.hint;
});
trackHint.textContent = course.hint;

function resetInput() {
  const captured = pointer;
  pointer = null;
  touchSteering = 0;
  if (captured !== null && stick.hasPointerCapture(captured)) stick.releasePointerCapture(captured);
  keys.clear();
  knob.style.transform = '';
}

function setPointerPosition(event) {
  const rect = stick.getBoundingClientRect();
  touchSteering = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width * .29), -1, 1);
}

stick.addEventListener('pointerdown', event => {
  if (pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  stick.setPointerCapture(pointer);
  setPointerPosition(event);
});
stick.addEventListener('pointermove', event => {
  if (event.pointerId === pointer) setPointerPosition(event);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stick.addEventListener(type, event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    touchSteering = 0;
  });
}
window.addEventListener('keydown', event => {
  if (!race || race.done || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
  event.preventDefault();
  keys.add(event.key);
});
window.addEventListener('keyup', event => keys.delete(event.key));
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => {
  previousFrame = undefined;
  resetInput();
});

function updateHUD() {
  const { player } = race;
  lap.textContent = `Lap ${Math.min(LAPS, 1 + Math.floor(player.distance / LAP_LENGTH))} / ${LAPS}`;
  place.textContent = inFirst(race) ? '1st / 2' : '2nd / 2';
  speed.textContent = Math.round(player.speed * 2);
  progress.style.transform = `scaleX(${player.distance / (LAP_LENGTH * LAPS)})`;
  const message = countdown > 0 ? `${Math.ceil(countdown * 3 / COUNTDOWN)}` :
    player.messageTime > 0 ? player.message : race.time < .7 ? 'Go!' : '';
  if (callout.textContent !== message) callout.textContent = message;
}

function start(track) {
  race = createRace(driver, track);
  countdown = COUNTDOWN;
  accumulator = 0;
  resetInput();
  garage.hidden = true;
  results.hidden = true;
  cockpit.hidden = false;
  circuit.textContent = race.track.name;
  byId('rival').textContent = `vs. ${race.rival.character.name}`;
  updateHUD();
  cockpit.focus({ preventScroll: true });
}

function showGarage() {
  resetInput();
  race = null;
  cockpit.hidden = true;
  results.hidden = true;
  garage.hidden = false;
  byId('start').focus();
}

function finish() {
  resetInput();
  const won = inFirst(race);
  byId('medal').textContent = won ? '🏆' : '🏁';
  byId('result-track').textContent = race.track.name;
  byId('outcome').textContent = won ? 'You won the trophy!' : 'You finished second!';
  byId('details').textContent = `${race.player.character.name} finished in ${race.player.finished.toFixed(1)}s against ${race.rival.character.name}.`;
  cockpit.hidden = true;
  results.hidden = false;
  byId('outcome').focus();
}

byId('start').addEventListener('click', () => start(course === randomTrack ? undefined : course));
byId('rematch').addEventListener('click', () => start(race.track));
byId('exit').addEventListener('click', showGarage);
byId('back').addEventListener('click', showGarage);

function frame(now) {
  const dt = previousFrame === undefined ? 0 : Math.min(.1, (now - previousFrame) / 1000);
  previousFrame = now;
  if (race) {
    if (!race.done) {
      const keyboard = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
      const steer = pointer === null ? keyboard : touchSteering;
      knob.style.transform = `translateX(${steer * 58}%)`;
      const waiting = Math.min(dt, countdown);
      countdown -= waiting;
      accumulator += dt - waiting;
      while (accumulator >= STEP && !race.done) {
        advance(race, STEP, steer);
        accumulator -= STEP;
      }
      if (race.done) finish();
      else updateHUD();
    }
    render(race.track, race.player, race.rival, race.time);
  } else {
    if (!reducedMotion.matches) previewTime += dt;
    render(course === randomTrack ? tracks[0] : course,
      { character: driver, distance: 22 + previewTime * 18, x: 4, jump: 0, steer: 0, boost: 0 }, null, previewTime);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
